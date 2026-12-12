import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { getGame } from '@/lib/game';
import { gameFailure } from '@/lib/game-response';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.id || session.user.gamemaster || session.user.killed) {
      return new Response(null, { status: 403 });
    }
    const game = await getGame();
    if (game.status !== 'RUNNING' || !game.ffa)
      return new Response(null, { status: 404 });

    const players = await prisma.user.findMany({
      where: { killed: false, gamemaster: false, id: { not: session.user.id } },
      select: { firstName: true, lastName: true, id: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });
    return Response.json(players, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    return gameFailure(error);
  }
}
