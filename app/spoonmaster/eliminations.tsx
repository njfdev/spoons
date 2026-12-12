'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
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
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  getDisputeQueue,
  reportStatus,
  type EliminationReport,
} from '@/lib/elimination-review';

const campusTime = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/New_York',
});

function formatTimestamp(value: string) {
  return campusTime.format(new Date(value));
}

const reviewerLabels: Record<string, string> = {
  admin: 'Site admin',
  gamemaster: 'Gamemaster',
  victim: 'Eliminated player',
};

export default function Eliminations({
  onReview,
}: {
  onReview: () => Promise<void>;
}) {
  const [reports, setReports] = useState<EliminationReport[] | null>(null);
  const [view, setView] = useState<'disputes' | 'all'>('disputes');
  const [refresh, setRefresh] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);

  useEffect(() => {
    let controller: AbortController | undefined;
    const load = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;

      try {
        const response = await fetch('/api/admin/kills', {
          signal: request.signal,
        });
        if (!response.ok) {
          if (response.status === 403) setReports(null);
          throw new Error('Could not load reports');
        }
        const { kills }: { kills: EliminationReport[] } = await response.json();
        if (!request.signal.aborted) {
          setReports(kills);
          setLoadError(false);
        }
      } catch {
        if (!request.signal.aborted) setLoadError(true);
      }
    };

    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 30_000);
    return () => {
      clearInterval(timer);
      controller?.abort();
    };
  }, [refresh]);

  const disputes = getDisputeQueue(reports ?? []);
  const shown = view === 'disputes' ? disputes : (reports ?? []);

  async function review(id: number, action: 'approve' | 'revert') {
    setPendingId(id);
    try {
      const response = await fetch(`/api/admin/kills/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? 'Could not update this report.');
      }
      setReports(
        (current) => current?.filter((report) => report.id !== id) ?? null
      );
      toast.success(
        action === 'approve' ? 'Report approved.' : 'Elimination reverted.'
      );
      void onReview().catch(() =>
        toast.error('Could not refresh the player roster.')
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not update this report.'
      );
    } finally {
      setRefresh((value) => value + 1);
      setPendingId(null);
    }
  }

  return (
    <section>
      <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
        <h2 className='text-2xl font-semibold'>Elimination Review</h2>
        <Button
          variant='secondary'
          onClick={() => setRefresh((value) => value + 1)}
        >
          Refresh
        </Button>
      </div>
      <div className='mb-4 flex flex-wrap gap-2' aria-label='Filter reports'>
        <Button
          variant={view === 'disputes' ? 'default' : 'outline'}
          aria-pressed={view === 'disputes'}
          onClick={() => setView('disputes')}
        >
          Open Disputes{reports && ` (${disputes.length})`}
        </Button>
        <Button
          variant={view === 'all' ? 'default' : 'outline'}
          aria-pressed={view === 'all'}
          onClick={() => setView('all')}
        >
          All Reports
        </Button>
      </div>
      {loadError && (
        <p className='mb-3 text-red-400' role='alert'>
          Could not refresh reports. Try again.
        </p>
      )}
      {!reports ? (
        !loadError && <p role='status'>Loading reports…</p>
      ) : shown.length === 0 ? (
        <p>
          {view === 'disputes'
            ? 'No open disputes.'
            : 'No elimination reports in this round.'}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Status</TableHead>
              <TableHead>Reported By</TableHead>
              <TableHead>Eliminated Player</TableHead>
              <TableHead>Timeline (Eastern)</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((report) => {
              const status = reportStatus(report);
              const resolvedAt = report.revertedAt ?? report.approvedAt;
              const reviewer =
                report.resolvedByRole && reviewerLabels[report.resolvedByRole];
              return (
                <TableRow key={report.id}>
                  <TableCell className='font-medium'>{status}</TableCell>
                  <TableCell>
                    {report.killer.firstName} {report.killer.lastName}
                  </TableCell>
                  <TableCell>
                    {report.victim.firstName} {report.victim.lastName}
                  </TableCell>
                  <TableCell>
                    <p>Reported {formatTimestamp(report.createdAt)}</p>
                    {report.contestedAt && (
                      <p>Contested {formatTimestamp(report.contestedAt)}</p>
                    )}
                    {resolvedAt && (
                      <p>
                        {status} {formatTimestamp(resolvedAt)}
                        {reviewer && ` · ${reviewer}`}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    {status !== 'Reverted' && (
                      <div className='flex flex-wrap gap-2'>
                        {status !== 'Approved' && (
                          <Button
                            disabled={pendingId !== null}
                            onClick={() => review(report.id, 'approve')}
                          >
                            Approve
                          </Button>
                        )}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              disabled={pendingId !== null}
                              variant='destructive'
                            >
                              Revert
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>
                                Revert this elimination?
                              </AlertDialogTitle>
                              <AlertDialogDescription>
                                This restores {report.victim.firstName}{' '}
                                {report.victim.lastName} to the round.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => review(report.id, 'revert')}
                              >
                                Revert elimination
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
