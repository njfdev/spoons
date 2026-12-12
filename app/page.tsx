import Image from 'next/image';
import NavBar, { NavbarProvider } from '@/components/navbar';
import Countdown from '@/components/homepage/countdown';
import SpoonsGameFooter from '@/components/homepage/footer';
import { SEASON_START_ISO } from '@/lib/season';

const landingOnly = process.env.NEXT_PUBLIC_SPOONS_LANDING_ONLY === 'true';

export default function Home() {
  return (
    <>
      {!landingOnly && (
        <NavbarProvider>
          <NavBar current='home' />
        </NavbarProvider>
      )}
      <main>
        <section className='mx-auto flex min-h-[32rem] max-w-4xl flex-col items-center justify-center px-5 py-14 text-center lg:min-h-[38rem]'>
          <h1 className='text-6xl font-bold sm:text-7xl lg:text-9xl'>
            Spoons 2027
          </h1>
          <div className='my-4 flex justify-center' aria-hidden='true'>
            <Image
              src='/spoon.svg'
              alt=''
              width={220}
              height={220}
              className='flippedSpoon w-36 sm:w-52'
              priority
            />
            <Image
              src='/spoon.svg'
              alt=''
              width={220}
              height={220}
              className='w-36 sm:w-52'
              priority
            />
          </div>
          <p className='mb-2 text-2xl font-semibold sm:text-3xl'>
            Begins <time dateTime={SEASON_START_ISO}>February 1</time>
          </p>
          <Countdown />
        </section>
        <SpoonsGameFooter landingOnly={landingOnly} />
      </main>
    </>
  );
}
