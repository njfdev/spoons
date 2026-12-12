import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { gameTransaction, submitElimination } from '@/lib/game';
import { gameFailure, readGameBody } from '@/lib/game-response';

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.id || session.user.gamemaster) {
      return Response.json(
        { error: 'Sign in as a registered player.' },
        { status: 403 }
      );
    }
    const report = await readGameBody(request);
    await gameTransaction((db) =>
      submitElimination(db, session.user.id, report)
    );
    return Response.json({ success: true });
  } catch (error) {
    return gameFailure(error);
  }
}
