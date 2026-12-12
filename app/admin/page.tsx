import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { notFound } from 'next/navigation';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import NavBar, { NavbarProvider } from '@/components/navbar';
import { getGame } from '@/lib/game';
import prisma from '@/lib/prisma';
import Gamemasters from './gamemasters';

export default async function SiteAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user.admin) notFound();

  const [game, people] = await Promise.all([
    getGame(),
    prisma.user.findMany({
      select: { id: true, email: true, gamemaster: true },
      orderBy: { email: 'asc' },
    }),
  ]);

  return (
    <main>
      <NavbarProvider>
        <NavBar current='admin' />
      </NavbarProvider>
      <div className='mx-auto max-w-3xl space-y-6 p-8'>
        <h1 className='text-4xl font-bold'>Site Admin</h1>
        <p>
          Season 2027 · Round {game.round} · {game.status}
        </p>
        <Link className='underline' href='/spoonmaster'>
          Open Spoonmaster Dashboard
        </Link>
        <Gamemasters people={people} canEdit={game.status === 'PREGAME'} />
      </div>
    </main>
  );
}
