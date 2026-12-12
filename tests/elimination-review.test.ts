import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDisputeQueue, reportStatus } from '../lib/elimination-review';

const report = {
  id: 1,
  createdAt: '2027-02-01T12:00:00.000Z',
  approved: false,
  contest: false,
  contestedAt: null,
  revertedAt: null,
};

test('moderation displays the current report outcome', () => {
  assert.equal(reportStatus(report), 'Pending');
  assert.equal(reportStatus({ ...report, contest: true }), 'Contested');
  assert.equal(reportStatus({ ...report, approved: true }), 'Approved');
  assert.equal(
    reportStatus({
      ...report,
      approved: true,
      revertedAt: '2027-02-01T14:00:00.000Z',
    }),
    'Reverted'
  );
});

test('the queue displays only open disputes in the order they were opened', () => {
  const latest = {
    ...report,
    id: 2,
    contest: true,
    contestedAt: '2027-02-01T14:00:00.000Z',
  };
  const oldest = {
    ...report,
    id: 3,
    contest: true,
    contestedAt: '2027-02-01T13:00:00.000Z',
  };
  const historical = { ...oldest, id: 4, contest: false, approved: true };
  const reverted = { ...oldest, id: 5, revertedAt: '2027-02-01T15:00:00.000Z' };
  const legacy = { ...report, id: 6, contest: true };
  const mixed = [latest, oldest, historical, reverted, legacy, report];
  assert.deepEqual(
    getDisputeQueue(mixed).map(({ id }) => id),
    [6, 3, 2]
  );
  assert.equal(mixed[0], latest);
});
