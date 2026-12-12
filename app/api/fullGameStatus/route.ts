import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { getGame, roundFilter } from '@/lib/game';
import { gameFailure } from '@/lib/game-response';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.id && !session?.user.gamemaster) {
      return new Response(null, { status: 403 });
    }
    const game = await getGame();
    const players = await prisma.user.findMany({
      where: { gamemaster: false },
      select: {
        nickname: true,
        firstName: true,
        lastName: true,
        killed: true,
        _count: { select: { Kills: { where: roundFilter(game.round) } } },
      },
    });
    const data: AnonPlayerObj[] = players.map((player) => ({
      nickname: player.nickname,
      alive: !player.killed,
      kills: player._count.Kills,
      ...(game.showRealNames
        ? { firstName: player.firstName, lastName: player.lastName }
        : {}),
    }));
    return Response.json(
      { data },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return gameFailure(error);
  }
}

export interface FullGameStatus {
  data: AnonPlayerObj[];
}

export interface AnonPlayerObj {
  nickname: string;
  alive: boolean;
  kills: number;
  firstName?: string;
  lastName?: string;
}
