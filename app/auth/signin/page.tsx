'use client';

import Image from 'next/image';
import { signIn, useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';

function SignInPage() {
  const { status, data: session } = useSession();
  const router = useRouter();
  const error = useSearchParams().get('error');

  useEffect(() => {
    if (status === 'authenticated' && session) {
      router.replace(
        session.user.admin
          ? '/admin'
          : session.user.gamemaster
            ? '/spoonmaster'
            : session.user.id
              ? '/'
              : '/account'
      );
    }
  }, [status, session, router]);

  return (
    <main className='flex min-h-screen items-center justify-center p-5'>
      <div className='bg-card w-full max-w-sm rounded-2xl p-6 text-center'>
        <Image
          src='/favicon.png'
          alt=''
          width={100}
          height={100}
          className='mx-auto mb-4'
        />
        <h1 className='mb-2 text-4xl'>Sign In</h1>
        <p>Use your NCSSM Google account.</p>
        {error && (
          <p role='alert' className='mt-3 text-red-400'>
            {error === 'AccessDenied'
              ? 'This account could not sign in. Check that registration is open and that you selected your NCSSM account.'
              : 'Google sign-in could not be completed. Try again.'}
          </p>
        )}
        <button
          type='button'
          className='mt-6 w-full rounded bg-gray-100 px-4 py-3 text-lg text-stone-950 hover:bg-gray-300'
          onClick={() => signIn('google', { callbackUrl: '/auth/signin' })}
        >
          Sign in with Google
        </button>
      </div>
    </main>
  );
}

export default function SignIn() {
  return (
    <Suspense>
      <SignInPage />
    </Suspense>
  );
}
