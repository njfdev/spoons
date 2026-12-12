interface ReportState {
  id: number;
  createdAt: string;
  approved: boolean;
  contest: boolean;
  contestedAt: string | null;
  revertedAt: string | null;
}

interface PlayerName {
  firstName: string;
  lastName: string;
}

export interface EliminationReport extends ReportState {
  killer: PlayerName;
  victim: PlayerName;
  approvedAt: string | null;
  resolvedByRole: string | null;
}

export function reportStatus(report: ReportState) {
  if (report.revertedAt) return 'Reverted';
  if (report.approved) return 'Approved';
  return report.contest ? 'Contested' : 'Pending';
}

export function getDisputeQueue<T extends ReportState>(reports: T[]): T[] {
  return reports
    .filter((report) => reportStatus(report) === 'Contested')
    .sort((left, right) => {
      const openedAt = Date.parse(left.contestedAt ?? left.createdAt);
      const nextOpenedAt = Date.parse(right.contestedAt ?? right.createdAt);
      return openedAt - nextOpenedAt || left.id - right.id;
    });
}
