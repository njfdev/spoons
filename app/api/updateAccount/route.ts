import { getServerSession } from 'next-auth';
import { getToken } from 'next-auth/jwt';
import type { NextRequest } from 'next/server';
import { authOptions } from '../auth/[...nextauth]/auth';
import { gameTransaction, getGame } from '@/lib/game';
import { gameFailure, readGameBody } from '@/lib/game-response';
import { GameError } from '@/lib/game-rules';
import { playerProfile } from '@/lib/player-profile';
import { schoolEmail } from '@/lib/school-auth';

export async function POST(request: NextRequest) {
  try {
    const [session, token] = await Promise.all([
      getServerSession(authOptions),
      getToken({ req: request }),
    ]);
    const email = schoolEmail(session?.user.email);
    const subject = token?.googleSubject;
    if (
      !email ||
      token?.email !== email ||
      typeof subject !== 'string' ||
      session?.user.admin
    ) {
      return new Response(null, { status: 403 });
    }

    const profile = playerProfile(await readGameBody(request));
    const registered = await gameTransaction(async (db) => {
      const existing = await db.user.findUnique({ where: { email } });
      if (existing) {
        if (existing.googleSubject !== subject)
          throw new GameError('Sign in again to update your account.', 403);
        const game = await getGame(db);
        if (
          game.status === 'RUNNING' &&
          (profile.firstName !== existing.firstName ||
            profile.lastName !== existing.lastName)
        ) {
          throw new GameError(
            'Contact the Spoonmaster to change your name during a round.',
            409
          );
        }
        await db.user.update({ where: { id: existing.id }, data: profile });
        return false;
      } else {
        const game = await getGame(db);
        if (!game.signUpsOpen || game.status !== 'PREGAME') {
          throw new GameError('New player registration is closed.', 409);
        }
        await db.user.create({
          data: { ...profile, email, googleSubject: subject },
        });
        return true;
      }
    });
    return Response.json({ registered });
  } catch (error) {
    return gameFailure(error);
  }
}
