'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

interface Account {
  id: number;
  email: string;
  gamemaster: boolean;
}

export default function Gamemasters({
  people,
  canEdit,
}: {
  people: Account[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [id, setId] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const account = people.find((person) => String(person.id) === id);

  async function setRole(person: Account) {
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/admin/gamemasters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: person.id, gamemaster: !person.gamemaster }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(result?.error ?? 'Could not change access.');
      setMessage(
        person.gamemaster
          ? 'Gamemaster access removed.'
          : 'Gamemaster access granted.'
      );
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Could not change access.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className='bg-card space-y-4 rounded-lg p-5'>
      <h2 className='text-2xl font-semibold'>Gamemasters</h2>
      {people
        .filter((person) => person.gamemaster)
        .map((person) => (
          <p key={person.id}>{person.email}</p>
        ))}
      {!canEdit ? (
        <p>Manage gamemaster access in pregame.</p>
      ) : people.length ? (
        <div className='flex flex-wrap gap-3'>
          <select
            aria-label='Account to manage'
            className='bg-background rounded border px-3'
            value={id}
            onChange={(event) => setId(event.target.value)}
          >
            <option value=''>Choose an account</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.email}
              </option>
            ))}
          </select>
          <Button
            disabled={!account || saving}
            onClick={() => account && setRole(account)}
          >
            {account?.gamemaster
              ? 'Remove gamemaster access'
              : 'Grant gamemaster access'}
          </Button>
        </div>
      ) : (
        <p>
          Create a school account in the Spoonmaster Dashboard to assign a
          gamemaster.
        </p>
      )}
      {message && <p role='status'>{message}</p>}
    </section>
  );
}
