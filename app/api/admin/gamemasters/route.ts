import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { gameTransaction, requirePregame } from '@/lib/game';
import { gameFailure, readGameBody, readGameId } from '@/lib/game-response';
import { GameError } from '@/lib/game-rules';
import { isSiteAdmin, schoolEmail } from '@/lib/school-auth';

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.admin) return new Response(null, { status: 403 });
    const { id, gamemaster } = await readGameBody(request);
    if (typeof gamemaster !== 'boolean')
      throw new GameError('Select an access level.');
    const playerId = readGameId(id);

    await gameTransaction(async (db) => {
      await requirePregame(db);
      const player = await db.user.findUnique({ where: { id: playerId } });
      const email = schoolEmail(player?.email);
      if (!email || isSiteAdmin(email))
        throw new GameError('Select an eligible school account.');
      if (
        gamemaster &&
        (await db.targetRules.count({
          where: { OR: [{ player1id: playerId }, { player2id: playerId }] },
        }))
      )
        throw new GameError(
          'Remove target rules involving this player first.',
          409
        );
      await db.user.update({
        where: { id: playerId },
        data: { gamemaster, currentTarget: null },
      });
    });
    return Response.json({ success: true });
  } catch (error) {
    return gameFailure(error);
  }
}
