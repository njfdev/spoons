import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { gameTransaction, requirePregame } from '@/lib/game';
import { gameFailure, readGameBody, readGameId } from '@/lib/game-response';
import { GameError, targetRing } from '@/lib/game-rules';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user.gamemaster) return new Response(null, { status: 403 });
  return Response.json({ rules: await prisma.targetRules.findMany() });
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.gamemaster) return new Response(null, { status: 403 });
    const data = await readGameBody(request);
    const rule = {
      type: 0,
      player1id: readGameId(data.player1id),
      player2id: readGameId(data.player2id),
    };
    const saved = await gameTransaction(async (db) => {
      await requirePregame(db);
      const rules = await db.targetRules.findMany();
      if (
        rules.some(
          ({ player1id, player2id }) =>
            player1id === rule.player1id && player2id === rule.player2id
        )
      ) {
        throw new GameError('This target rule already exists.', 409);
      }
      const players = await db.user.findMany({
        where: { gamemaster: false },
        select: { id: true },
      });
      targetRing(
        players.map(({ id }) => id),
        [...rules, rule]
      );
      return db.targetRules.create({ data: rule });
    });
    return Response.json({ rule: saved }, { status: 201 });
  } catch (error) {
    return gameFailure(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.gamemaster) return new Response(null, { status: 403 });
    const id = readGameId((await readGameBody(request)).id);
    await gameTransaction(async (db) => {
      await requirePregame(db);
      const deleted = await db.targetRules.deleteMany({ where: { id } });
      if (deleted.count === 0)
        throw new GameError('Target rule not found.', 404);
    });
    return Response.json({ success: true });
  } catch (error) {
    return gameFailure(error);
  }
}
