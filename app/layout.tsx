import type { Metadata } from 'next';
import './globals.css';
import Script from 'next/script';
import { Roboto } from 'next/font/google';
import React from 'react';
import SessionWrapper from '@/app/wrapper';

export const metadata: Metadata = {
  title: 'Spoons 2027 🥄',
  description: 'Cover your nose, watch your shoulder',
  icons: '/favicon.png',
};

const roboto = Roboto({
  weight: '400',
  subsets: ['latin'],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang='en' className={roboto.className}>
      <body className='dark'>
        <SessionWrapper landingOnly={process.env.NEXT_PUBLIC_SPOONS_LANDING_ONLY === 'true'}>
          {children}
        </SessionWrapper>
        <Script
          src='https://lytics.njf.dev/script.js'
          data-website-id='fab5fd00-661d-45a0-8352-395129367677'
          data-exclude-search='true'
          data-exclude-hash='true'
          strategy='afterInteractive'
        />
      </body>
    </html>
  );
}
