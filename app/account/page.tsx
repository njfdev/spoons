'use client';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSession } from 'next-auth/react';
import NavBar, { NavbarProvider } from '@/components/navbar';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { AccountUpdate } from '@/lib/player-profile';
import { halls } from '@/app/api/auth/[...nextauth]/halls';
import { Input } from '@/components/ui/input';
import { trackGameEvent } from '@/lib/analytics';

export default function AccountPage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'unauthenticated') {
      const timeout = setTimeout(() => router.push('/auth/signin'), 200);
      return () => clearTimeout(timeout);
    }
  }, [status, router]);

  if (status !== 'authenticated') return null;
  if (session.user.admin) {
    return (
      <p className='p-8'>
        Manage this account from{' '}
        <a className='underline' href='/admin'>
          Site Admin
        </a>
        .
      </p>
    );
  }
  return (
    <AccountForm key={session.user.email} user={session.user} update={update} />
  );
}

function AccountForm({
  user,
  update,
}: {
  user: NonNullable<ReturnType<typeof useSession>['data']>['user'];
  update: () => Promise<unknown>;
}) {
  const [nickname, setNickname] = useState(user.nickname ?? '');
  const [firstName, setFirstName] = useState(user.firstName ?? '');
  const [lastName, setLastName] = useState(user.lastName ?? '');
  const [phone, setPhone] = useState(user.phone ?? '');
  const [hallId, setHallId] = useState(user.hallId ?? '');
  const [grade, setGrade] = useState(user.grade ?? '');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const saveSubmit = async () => {
    const data: AccountUpdate = {
      nickname,
      firstName,
      lastName,
      phone,
      hallId,
      grade,
    };
    if (Object.values(data).some((value) => !value.trim())) {
      setMessage('Please fill out all fields.');
      return;
    }

    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/updateAccount', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(result?.error ?? 'Could not save your account.');
      if (result?.registered) trackGameEvent('registration_completed');
      setMessage('Account saved.');
      await update();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Could not save your account.'
      );
    } finally {
      setSaving(false);
    }
  };

  const resetFields = () => {
    setNickname(user.nickname ?? '');
    setFirstName(user.firstName ?? '');
    setLastName(user.lastName ?? '');
    setPhone(user.phone ?? '');
    setHallId(user.hallId ?? '');
    setGrade(user.grade ?? '');
    setMessage('');
  };

  return (
    <>
      <NavbarProvider>
        <NavBar current={'updateAccount'} />
      </NavbarProvider>
      <div className='flex h-screen items-center justify-center'>
        <div className='bg-card flex w-[85%] flex-col gap-y-2 rounded-2xl px-3 py-5 pb-10 lg:w-1/2 lg:p-5'>
          <h1 className='text-center text-4xl font-semibold'>
            Account Information
          </h1>
          {!user.id ? (
            <p className='mb-2 w-full px-4 text-center lg:px-24'>
              You are{' '}
              <span className='underline decoration-red-600 decoration-2'>
                not currently enrolled
              </span>{' '}
              in Spoons. In order to enroll, fill out the information below and
              click save.
            </p>
          ) : (
            <p className='w-full px-4 pb-5 text-center lg:px-24'>
              You are enrolled in Spoons. You may wait for the game to begin.
            </p>
          )}

          <div className='flex flex-col gap-x-2 md:flex-row'>
            <div className='w-full md:w-1/2'>
              <div>
                <p>Nickname/Alias</p>
                <Input
                  maxLength={20}
                  placeholder='JohnDoe27'
                  onChange={(event) => setNickname(event.target.value)}
                  value={nickname}
                />
              </div>
              <div>
                <p>First Name</p>
                <Input
                  maxLength={100}
                  placeholder='John'
                  onChange={(event) => setFirstName(event.target.value)}
                  value={firstName}
                />
              </div>
              <div>
                <p>Last Name</p>
                <Input
                  maxLength={100}
                  placeholder='Doe'
                  onChange={(event) => setLastName(event.target.value)}
                  value={lastName}
                />
              </div>
            </div>
            <div className='w-full md:w-1/2'>
              <div>
                <p>Phone Number</p>
                <Input
                  maxLength={20}
                  placeholder='123-456-7890'
                  onChange={(event) => setPhone(event.target.value)}
                  value={phone}
                />
              </div>
              <div>
                <p>Residence Hall</p>
                <Select
                  value={hallId}
                  onValueChange={(selectedOption) => {
                    setHallId(selectedOption);
                  }}
                >
                  <SelectTrigger className='w-full'>
                    <SelectValue placeholder="John's Place" />
                  </SelectTrigger>
                  <SelectContent>
                    {halls.map((hall) => (
                      <SelectItem key={hall.value} value={hall.value}>
                        {hall.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p>Grade</p>
                <Select
                  value={grade}
                  onValueChange={(selectedOption) => {
                    setGrade(selectedOption);
                  }}
                >
                  <SelectTrigger className='w-full'>
                    <SelectValue placeholder='Super Senior ' />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='S'>Senior</SelectItem>
                    <SelectItem value='J'>Junior</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          {message && <p role='status'>{message}</p>}
          <div className='flex flex-row gap-x-2'>
            <Button onClick={saveSubmit} disabled={saving}>
              Save
            </Button>
            <Button onClick={resetFields} variant='destructive'>
              Reset
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
