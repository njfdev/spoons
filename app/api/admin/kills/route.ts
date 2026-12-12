import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { getGame, SEASON } from '@/lib/game';
import { gameFailure } from '@/lib/game-response';
import prisma from '@/lib/prisma';
import type { EliminationReport } from '@/lib/elimination-review';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.gamemaster) return new Response(null, { status: 403 });

    const { round } = await getGame();
    const reports = await prisma.kill.findMany({
      where: { season: SEASON, round },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        createdAt: true,
        approved: true,
        contest: true,
        contestedAt: true,
        approvedAt: true,
        revertedAt: true,
        resolvedByRole: true,
        killer: { select: { firstName: true, lastName: true } },
        victim: { select: { firstName: true, lastName: true } },
      },
    });
    const kills: EliminationReport[] = reports.map((report) => ({
      ...report,
      createdAt: report.createdAt.toISOString(),
      contestedAt: report.contestedAt?.toISOString() ?? null,
      approvedAt: report.approvedAt?.toISOString() ?? null,
      revertedAt: report.revertedAt?.toISOString() ?? null,
    }));
    return Response.json(
      { kills },
      {
        headers: { 'Cache-Control': 'private, no-store' },
      }
    );
  } catch (error) {
    return gameFailure(error);
  }
}
