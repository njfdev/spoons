import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { notFound } from 'next/navigation';
import { getGame, roundFilter } from '@/lib/game';
import type { KillData } from '@/app/spoonmaster/dash';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session && session.user.gamemaster) {
    try {
      const { round } = await getGame();
      const kills: KillData[] = await prisma.kill.findMany({
        where: roundFilter(round),
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          createdAt: true,
          approved: true,
          contest: true,

          killer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
            },
          },
          victim: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
            },
          },
        },
      });
      return Response.json(
        { kills },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    } catch (error) {
      console.error('Error fetching kills:', error);
      return new Response(JSON.stringify({ error: 'Failed to fetch kills' }), {
        status: 500,
      });
    }
  }
  return notFound();
}
