'use client';

import React from 'react';
import { SessionProvider } from 'next-auth/react';

export default function SessionWrapper({
  children,
  landingOnly,
}: Readonly<{
  children: React.ReactNode;
  landingOnly: boolean;
}>) {
  return (
    <SessionProvider session={landingOnly ? null : undefined} refetchOnWindowFocus={!landingOnly}>
      {children}
    </SessionProvider>
  );
}
