import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { gameTransaction, requirePregame } from '@/lib/game';
import { gameFailure, readGameBody } from '@/lib/game-response';
import { GameError } from '@/lib/game-rules';
import { schoolEmail, isSiteAdmin } from '@/lib/school-auth';
import { playerProfile } from '@/lib/player-profile';

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user.gamemaster) return new Response(null, { status: 403 });
    const data = await readGameBody(request);
    const email = schoolEmail(data.email);
    if (!email || isSiteAdmin(email))
      throw new GameError('Enter an eligible NCSSM email.');
    const profile = playerProfile(data);
    await gameTransaction(async (db) => {
      await requirePregame(db);
      if (await db.user.findUnique({ where: { email } })) {
        throw new GameError('A player with this email already exists.', 409);
      }
      await db.user.create({ data: { ...profile, email } });
    });
    return Response.json({ message: 'Player created.' }, { status: 201 });
  } catch (error) {
    return gameFailure(error);
  }
}
