'use client';

import { useEffect, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import NavBar, { NavbarProvider } from '@/components/navbar';
import { SessionProvider } from 'next-auth/react';
import { Input } from '@/components/ui/input';
import { halls } from '@/app/api/auth/[...nextauth]/halls';
import { Toaster, toast } from 'sonner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

async function dashboardData<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(await getDashboardError(response));
  return response.json();
}

async function getDashboardError(response: Response) {
  const body = await response.json().catch(() => null);
  return body?.error ?? 'The request could not be completed.';
}

interface GameState {
  status: string;
  ffa: boolean;
  showRealNames: boolean;
  signUpsOpen: boolean;
}

interface targetData {
  firstName: string;
  lastName: string;
  currentTarget: number;
  id: number;
  hallId: string;
}

interface targetRule {
  id: number;
  type: number; // 0 = "Target"
  player1id: number;
  player2id: number;
}

interface PlayerData {
  id: number;
  email: string;
  nickname: string;
  firstName: string;
  lastName: string;
  hallId: string;
  grade: string;
  phone: string;
  totalKills: number;
  currentTarget: string | null;
  killed: boolean;
  killedBy: string | null;
  gamemaster: boolean;
}

export interface KillData {
  id: number;
  createdAt: Date;
  approved: boolean;
  contest: boolean;
  killer: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
  victim: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
}

export function Dashboard() {
  const [ffa, setFFA] = useState(false);
  const [signUpsOpen, setSignUpsOpen] = useState(false);
  const [changingGame, setChangingGame] = useState(false);
  const [showRealNames, setShowRealNames] = useState(false);
  const [gameState, setGameState] = useState('PREGAME');
  const [targets, setTargets] = useState<targetData[]>([]);
  const [selectedHall, setSelectedHall] = useState('');
  const hallTargets = targets.filter(
    (target) => target.hallId === selectedHall
  );
  const [targetRules, setTargetRules] = useState<targetRule[]>([]);
  const [newRule, setNewRule] = useState({
    player1id: '',
    player2id: '',
  });

  const fetchTargetRules = async () => {
    const { rules } = await dashboardData<{ rules: targetRule[] }>(
      '/api/admin/targetRules'
    );
    setTargetRules(rules);
  };

  const handleDeleteRule = async (id: number) => {
    await fetch(`/api/admin/targetRules`, {
      method: 'DELETE',
      body: JSON.stringify({
        id: id,
      }),
    });
    fetchTargetRules();
  };

  const handleCreateRule = async () => {
    const { player1id, player2id } = newRule;
    if (!player1id || !player2id) {
      toast.warning('Please select two players.');
      return;
    }

    const res = await fetch('/api/admin/targetRules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 0,
        player1id: Number(player1id),
        player2id: Number(player2id),
      }),
    });

    if (res.ok) {
      setNewRule({ player1id: '', player2id: '' });
      fetchTargetRules();
    } else {
      toast.warning(await getDashboardError(res));
    }
  };

  const [manualAccount, setManualAccount] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    hallId: '',
    grade: '',
    nickname: '',
  });

  const applyGameState = (data: GameState) => {
    setGameState(data.status);
    setFFA(data.ffa);
    setShowRealNames(data.showRealNames);
    setSignUpsOpen(data.signUpsOpen);
  };

  const fetchTargets = async () => {
    const { targets } = await dashboardData<{ targets: targetData[] }>(
      '/api/admin/targets'
    );
    setTargets(targets);
  };

  const updateGameState = async (change: Record<string, string | boolean>) => {
    setChangingGame(true);
    try {
      const res = await fetch('/api/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(change),
      });
      if (!res.ok) throw new Error(await getDashboardError(res));
      applyGameState(await res.json());
      await fetchTargets();
      if (change.state === 'PREGAME') await fetchKills();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not update the game.'
      );
    } finally {
      setChangingGame(false);
    }
  };

  const handleTargetsAction = async (action: string) => {
    const res = await fetch('/api/admin/targets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) return toast.error(await getDashboardError(res));
    await fetchTargets();
  };

  const handleGameStateAction = () => {
    const state =
      gameState === 'PREGAME'
        ? 'RUNNING'
        : gameState === 'RUNNING'
          ? 'POSTGAME'
          : 'PREGAME';
    const prompt =
      state === 'RUNNING'
        ? 'Start this round with standard targets and close registration?'
        : state === 'POSTGAME'
          ? 'End this round and close elimination submissions?'
          : 'Archive this round and return to pregame?';
    if (window.confirm(prompt)) void updateGameState({ state });
  };

  const handleManualAccountChange = (name: string, value: string) => {
    setManualAccount({ ...manualAccount, [name]: value });
  };

  const handleClearManualAccount = () => {
    setManualAccount({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      hallId: '',
      grade: '',
      nickname: '',
    });
  };

  const handleSaveManualAccount = async () => {
    const { firstName, lastName, email, phone, hallId, grade, nickname } =
      manualAccount;

    if (
      !firstName ||
      !lastName ||
      !email ||
      !phone ||
      !hallId ||
      !grade ||
      !nickname
    ) {
      toast.warning('Please fill out all fields before saving.');
      return;
    }

    try {
      const res = await fetch('/api/admin/createManualAccount', {
        method: 'POST',
        body: JSON.stringify(manualAccount),
      });

      if (res.ok) {
        toast.success('Account created successfully!');
        handleClearManualAccount();
        await fetchTargets();
        const { players } = await dashboardData<{ players: PlayerData[] }>(
          '/api/admin/players'
        );
        setPlayers(players);
      } else {
        toast.warning(await getDashboardError(res));
      }
    } catch {
      toast.warning('An error occurred. Please try again.');
    }
  };

  const [players, setPlayers] = useState<PlayerData[]>([]);
  const [playerSortKey, setPlayerSortKey] =
    useState<keyof PlayerData>('lastName');
  const [playerSortDir, setPlayerSortDir] = useState<'asc' | 'desc'>('asc');

  const handlePlayerSort = (key: keyof PlayerData) => {
    if (key === playerSortKey) {
      setPlayerSortDir(playerSortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setPlayerSortKey(key);
      setPlayerSortDir('asc');
    }
  };

  const sortedPlayers = [...players].sort((a, b) => {
    const aVal = a[playerSortKey];
    const bVal = b[playerSortKey];

    if (aVal == null && bVal == null) return 0;
    if (aVal == null) return 1;
    if (bVal == null) return -1;

    let comparison = 0;
    if (typeof aVal === 'string' && typeof bVal === 'string') {
      comparison = aVal.localeCompare(bVal);
    } else if (typeof aVal === 'number' && typeof bVal === 'number') {
      comparison = aVal - bVal;
    } else if (typeof aVal === 'boolean' && typeof bVal === 'boolean') {
      comparison = Number(aVal) - Number(bVal);
    }

    return playerSortDir === 'asc' ? comparison : -comparison;
  });

  const [kills, setKills] = useState<KillData[]>([]);

  const fetchKills = async () => {
    const res = await fetch('/api/admin/kills');
    if (res.ok) setKills((await res.json()).kills);
  };

  const handleRevertKill = async (killId: number) => {
    const res = await fetch('/api/admin/kills/revert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: killId }),
    });
    if (!res.ok) return toast.error(await getDashboardError(res));
    await fetchKills();
  };

  // Approve a kill
  const handleApproveKill = async (killId: number) => {
    const res = await fetch('/api/admin/kills/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: killId }),
    });
    if (!res.ok) return toast.error(await getDashboardError(res));
    await fetchKills();
  };

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.all([
      dashboardData<GameState>('/api/status', signal),
      dashboardData<{ targets: targetData[] }>('/api/admin/targets', signal),
      dashboardData<{ rules: targetRule[] }>('/api/admin/targetRules', signal),
      dashboardData<{ players: PlayerData[] }>('/api/admin/players', signal),
    ])
      .then(([game, { targets }, { rules }, { players }]) => {
        setGameState(game.status);
        setFFA(game.ffa);
        setShowRealNames(game.showRealNames);
        setSignUpsOpen(game.signUpsOpen);
        setTargets(targets);
        setTargetRules(rules);
        setPlayers(players);
      })
      .catch(() => {
        if (!signal.aborted) toast.error('Could not load the dashboard.');
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (gameState !== 'PREGAME') fetchKills();
  }, [gameState, ffa]);

  return (
    <div>
      <Toaster />
      <NavbarProvider>
        <NavBar current={'dashboard'} />
      </NavbarProvider>
      <main className='p-8'>
        <h1 className='mb-4 text-4xl font-bold'>Admin Dashboard</h1>

        {/* Game State Controls */}
        <div className='mb-6'>
          <h2 className='mb-2 text-2xl font-semibold'>Game State</h2>
          <p className='mb-1 text-lg'>
            Number of players:{' '}
            <span className='font-bold'>{targets.length}</span>
          </p>
          <p className='mb-4 text-lg'>
            Current game state: <span className='font-bold'>{gameState}</span>
          </p>
          <div className={'flex flex-row gap-4'}>
            <Button onClick={handleGameStateAction} disabled={changingGame}>
              {gameState === 'PREGAME' && 'Start Game'}
              {gameState === 'RUNNING' && 'End Game'}
              {gameState === 'POSTGAME' && 'Reset Game'}
            </Button>
            {gameState === 'PREGAME' && (
              <Button
                variant='secondary'
                disabled={changingGame}
                onClick={() => updateGameState({ signUpsOpen: !signUpsOpen })}
              >
                {signUpsOpen ? 'Close Signups' : 'Open Signups'}
              </Button>
            )}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant='secondary'
                  disabled={changingGame || ffa || gameState !== 'RUNNING'}
                >
                  {ffa ? 'FFA Enabled' : 'Enable FFA'}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Active players can target any other active player for the
                    rest of this round. The 15-minute reporting cooldown will
                    apply.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => updateGameState({ ffa: true })}
                  >
                    Continue
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant='secondary'>
                  {showRealNames ? 'Names Shown' : 'Names Hidden'}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Toggle Real Names</AlertDialogTitle>
                  <AlertDialogDescription>
                    {showRealNames
                      ? 'This will hide real names from logged-in users on the game status page.'
                      : 'This will show real names to logged-in users on the game status page.'}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() =>
                      updateGameState({ showRealNames: !showRealNames })
                    }
                  >
                    Continue
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Target Rules Section */}
        <Tabs defaultValue='targetRules'>
          <TabsList>
            <TabsTrigger value='targetRules'>Target Rules</TabsTrigger>
            <TabsTrigger value='targetManagement'>
              Target Management
            </TabsTrigger>
            <TabsTrigger value='manualAccCreator'>
              Manual Account Creator
            </TabsTrigger>
            <TabsTrigger value='targetsByHall'>
              View Targets By Hall
            </TabsTrigger>
            <TabsTrigger value='players'>Players</TabsTrigger>
            {gameState !== 'PREGAME' && (
              <TabsTrigger value='kills' onClick={fetchKills}>
                Eliminations
              </TabsTrigger>
            )}
          </TabsList>
          <TabsContent value='targetRules'>
            <h2 className='mb-2 text-2xl font-semibold'>Target Rules</h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Player 1</TableHead>
                  <TableHead>Player 2</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {targetRules.map((rule) => {
                  const player1 = targets.find((t) => t.id === rule.player1id);
                  const player2 = targets.find((t) => t.id === rule.player2id);

                  return (
                    <TableRow key={rule.id}>
                      <TableCell>Target</TableCell>
                      <TableCell>
                        {player1
                          ? `${player1.firstName} ${player1.lastName}`
                          : 'Unknown'}
                      </TableCell>
                      <TableCell>
                        {player2
                          ? `${player2.firstName} ${player2.lastName}`
                          : 'Unknown'}
                      </TableCell>
                      <TableCell>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant='destructive'>Delete</Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will permenantly delete this rule.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDeleteRule(rule.id)}
                              >
                                Continue
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {/* Create New Rule */}
            <div className='mt-4 flex gap-4'>
              <Select
                onValueChange={(id) =>
                  setNewRule({ ...newRule, player1id: id })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder='Select Player 1' />
                </SelectTrigger>
                <SelectContent>
                  {targets.map((player) => (
                    <SelectItem key={player.id} value={player.id.toString()}>
                      {player.firstName} {player.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                onValueChange={(id) =>
                  setNewRule({ ...newRule, player2id: id })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder='Select Player 2' />
                </SelectTrigger>
                <SelectContent>
                  {targets.map((player) => (
                    <SelectItem key={player.id} value={player.id.toString()}>
                      {player.firstName} {player.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={handleCreateRule}>Add Rule</Button>
            </div>
          </TabsContent>

          <TabsContent value='targetManagement'>
            {/* Targets Management */}
            <div className='mb-6'>
              <h2 className='mb-2 text-2xl font-semibold'>
                Targets Management
              </h2>
              <div className='flex gap-4'>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button>Create Targets</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Are you absolutely sure?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        This will create new targets. This action cannot be
                        undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => handleTargetsAction('create')}
                      >
                        Continue
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant='secondary'>Reshuffle Targets</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Are you absolutely sure?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        This will reshuffle all targets. This action cannot be
                        undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => handleTargetsAction('reshuffle')}
                      >
                        Continue
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant='destructive'>Clear Targets</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Are you absolutely sure?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        This will clear all targets are you sure?
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => handleTargetsAction('clear')}
                      >
                        Continue
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </TabsContent>

          <TabsContent value='manualAccCreator'>
            {/* Manual Account Creator */}
            <div className='mb-6'>
              <h2 className='mb-2 text-2xl font-semibold'>
                Manual Account Creator
              </h2>
              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                <Input
                  maxLength={20}
                  placeholder='First Name'
                  onChange={(e) =>
                    handleManualAccountChange('firstName', e.target.value)
                  }
                  value={manualAccount.firstName}
                />
                <Input
                  maxLength={20}
                  placeholder='Last Name'
                  onChange={(e) =>
                    handleManualAccountChange('lastName', e.target.value)
                  }
                  value={manualAccount.lastName}
                />
                <Input
                  maxLength={20}
                  placeholder='Nickname'
                  onChange={(e) =>
                    handleManualAccountChange('nickname', e.target.value)
                  }
                  value={manualAccount.nickname}
                />
                <Input
                  type='email'
                  value={manualAccount.email}
                  placeholder='Email'
                  onChange={(e) =>
                    handleManualAccountChange('email', e.target.value)
                  }
                />
                <Input
                  value={manualAccount.phone}
                  onChange={(e) =>
                    handleManualAccountChange('phone', e.target.value)
                  }
                  placeholder='Phone Number'
                />
                <Select
                  value={manualAccount.hallId}
                  onValueChange={(value) =>
                    handleManualAccountChange('hallId', value)
                  }
                >
                  <SelectTrigger className='w-full'>
                    <SelectValue placeholder='Hall' />
                  </SelectTrigger>
                  <SelectContent>
                    {halls.map((hall) => (
                      <SelectItem key={hall.value} value={hall.value}>
                        {hall.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={manualAccount.grade}
                  onValueChange={(value) =>
                    handleManualAccountChange('grade', value)
                  }
                >
                  <SelectTrigger className='w-full'>
                    <SelectValue placeholder='Grade' />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='J'>Junior</SelectItem>
                    <SelectItem value='S'>Senior</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className='mt-4 flex gap-4'>
                <Button onClick={handleSaveManualAccount}>Save</Button>
                <Button onClick={handleClearManualAccount} variant='outline'>
                  Clear
                </Button>
              </div>
            </div>
          </TabsContent>

          {gameState !== 'PREGAME' && (
            <TabsContent value='kills'>
              <div className='mb-3 flex items-center justify-between'>
                <h2 className='text-2xl font-semibold'>Recent Eliminations</h2>
                <Button variant='secondary' onClick={fetchKills}>
                  Refresh
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    {[
                      'Approved',
                      'Contested',
                      'Killer Name',
                      'Killer Email',
                      'Killer Phone',
                      'Victim Name',
                      'Victim Email',
                      'Victim Phone',
                      'Actions',
                    ].map((header, index) => (
                      <TableHead key={index}>{header}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {kills.map((kill) => (
                    <TableRow key={kill.id}>
                      <TableCell>{kill.approved ? 'Yes' : 'No'}</TableCell>
                      <TableCell>{kill.contest ? 'Yes' : 'No'}</TableCell>
                      <TableCell>
                        {`${kill.killer.firstName} ${kill.killer.lastName}`}
                      </TableCell>
                      <TableCell>{kill.killer.email}</TableCell>
                      <TableCell>{kill.killer.phone}</TableCell>
                      <TableCell>
                        {`${kill.victim.firstName} ${kill.victim.lastName}`}
                      </TableCell>
                      <TableCell>{kill.victim.email}</TableCell>
                      <TableCell>{kill.victim.phone}</TableCell>
                      <TableCell>
                        <Button onClick={() => handleApproveKill(kill.id)}>
                          Approve
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant='destructive'>Revert</Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>
                                Are you absolutely sure?
                              </AlertDialogTitle>
                              <AlertDialogDescription>
                                Reverting restores the eliminated player and
                                updates the game record.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleRevertKill(kill.id)}
                              >
                                Continue
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TabsContent>
          )}

          <TabsContent value='players'>
            <h2 className='mb-2 text-2xl font-semibold'>All Players</h2>
            <p className='mb-4 text-sm text-gray-500'>
              Click column headers to sort. {players.length} players enrolled.
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  {(
                    [
                      { key: 'id', label: 'ID' },
                      { key: 'firstName', label: 'First Name' },
                      { key: 'lastName', label: 'Last Name' },
                      { key: 'nickname', label: 'Nickname' },
                      { key: 'email', label: 'Email' },
                      { key: 'hallId', label: 'Hall' },
                      { key: 'grade', label: 'Grade' },
                      { key: 'phone', label: 'Phone', sortable: false },
                      { key: 'totalKills', label: 'Kills' },
                      { key: 'killed', label: 'Status' },
                      { key: 'killedBy', label: 'Killed By' },
                      { key: 'gamemaster', label: 'Admin' },
                    ] as const
                  ).map((col) => (
                    <TableHead
                      key={col.key}
                      onClick={() =>
                        !('sortable' in col && col.sortable === false) &&
                        handlePlayerSort(col.key as keyof PlayerData)
                      }
                      className={
                        !('sortable' in col && col.sortable === false)
                          ? 'cursor-pointer select-none'
                          : ''
                      }
                    >
                      {col.label}
                      {!('sortable' in col && col.sortable === false) &&
                        playerSortKey === col.key && (
                          <span className='ml-1'>
                            {playerSortDir === 'asc' ? '\u2191' : '\u2193'}
                          </span>
                        )}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedPlayers.map((player) => (
                  <TableRow key={player.id}>
                    <TableCell>{player.id}</TableCell>
                    <TableCell>{player.firstName}</TableCell>
                    <TableCell>{player.lastName}</TableCell>
                    <TableCell>{player.nickname}</TableCell>
                    <TableCell>{player.email}</TableCell>
                    <TableCell>{player.hallId}</TableCell>
                    <TableCell>{player.grade}</TableCell>
                    <TableCell>{player.phone}</TableCell>
                    <TableCell>{player.totalKills}</TableCell>
                    <TableCell>
                      {player.killed ? 'Eliminated' : 'Alive'}
                    </TableCell>
                    <TableCell>
                      {player.killedBy
                        ? (() => {
                            const killer = players.find(
                              (p) => p.id === parseInt(player.killedBy!)
                            );
                            return killer
                              ? `${killer.firstName} ${killer.lastName}`
                              : player.killedBy;
                          })()
                        : '-'}
                    </TableCell>
                    <TableCell>{player.gamemaster ? 'Yes' : '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TabsContent>

          <TabsContent value='targetsByHall'>
            {/* Hall Selector */}
            <div className='mb-6'>
              <h2 className='mb-2 text-2xl font-semibold'>
                View Targets by Hall
              </h2>

              <Select value={selectedHall} onValueChange={setSelectedHall}>
                <SelectTrigger className='w-64'>
                  <SelectValue placeholder='Hall' />
                </SelectTrigger>
                <SelectContent>
                  {halls.map((hall) => (
                    <SelectItem key={hall.value} value={hall.value}>
                      {hall.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className='mt-4'>
                {hallTargets.map((player: targetData, index: number) => {
                  const target = targets.find(
                    (d) => d.id == player.currentTarget
                  );

                  return (
                    <div
                      key={index}
                      className='mb-2 flex justify-between border border-gray-600 p-4'
                    >
                      <span>{player.firstName + ' ' + player.lastName}</span>
                      <span>
                        {target != null
                          ? target.firstName + ' ' + target.lastName
                          : 'No Target'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

export default function DashboardWrapper() {
  return (
    <SessionProvider>
      <Dashboard />
    </SessionProvider>
  );
}
