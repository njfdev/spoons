import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { gameTransaction, resolveElimination } from '@/lib/game';
import { gameFailure, readGameBody, readGameId } from '@/lib/game-response';

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.id || session.user.gamemaster)
      return new Response(null, { status: 403 });
    const id = readGameId((await readGameBody(request)).id);
    await gameTransaction((db) =>
      resolveElimination(db, 'contest', { id, victimId: session.user.id })
    );
    return Response.json({ success: true });
  } catch (error) {
    return gameFailure(error);
  }
}
