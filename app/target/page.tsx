import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { getGame } from '@/lib/game';
import MyTarget from './targetPage';

export default async function ServerMyTarget() {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/auth/signin');
  if (session.user.gamemaster) redirect('/spoonmaster');
  if (!session.user.id) redirect('/account');
  const game = await getGame();
  if (game.status === 'PREGAME')
    return <h1 className='p-8 text-2xl'>The game has not started.</h1>;
  return (
    <MyTarget initialFfa={game.ffa} roundOver={game.status === 'POSTGAME'} />
  );
}
