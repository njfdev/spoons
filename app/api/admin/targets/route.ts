import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { assignTargets, gameTransaction, requirePregame } from '@/lib/game';
import { gameFailure, readGameBody } from '@/lib/game-response';
import { GameError } from '@/lib/game-rules';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user.gamemaster) return new Response(null, { status: 403 });
  const targets = await prisma.user.findMany({
    where: { gamemaster: false },
    select: {
      id: true,
      hallId: true,
      firstName: true,
      lastName: true,
      currentTarget: true,
    },
  });
  return Response.json({ targets });
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.gamemaster) return new Response(null, { status: 403 });
    const { action } = await readGameBody(request);
    await gameTransaction(async (db) => {
      await requirePregame(db);
      if (action === 'clear') {
        await db.user.updateMany({ data: { currentTarget: null } });
      } else if (action === 'create' || action === 'reshuffle') {
        await assignTargets(db);
      } else {
        throw new GameError('Invalid assignment action.');
      }
    });
    return Response.json({ success: true });
  } catch (error) {
    return gameFailure(error);
  }
}
