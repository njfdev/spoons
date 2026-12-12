import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { gameTransaction, getGame, updateGame } from '@/lib/game';
import { gameFailure, readGameBody } from '@/lib/game-response';

export async function GET() {
  try {
    const { status, ffa, showRealNames, signUpsOpen } = await getGame();
    return Response.json({ status, ffa, showRealNames, signUpsOpen });
  } catch (error) {
    return gameFailure(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.gamemaster) return new Response(null, { status: 403 });
    const change = await readGameBody(request);
    const game = await gameTransaction((db) => updateGame(db, change));
    return Response.json(game);
  } catch (error) {
    return gameFailure(error);
  }
}
