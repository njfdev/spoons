import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  campusBounds,
  isFfaEnabled,
  parseKillReport,
  targetRing,
} from '../lib/game-rules';

test('standard play is the default and only the true setting enables FFA', () => {
  assert.equal(isFfaEnabled(undefined), false);
  assert.equal(isFfaEnabled('false'), false);
  assert.equal(isFfaEnabled('true'), true);
});

test('assignment links forced targets and keeps a single ring', () => {
  assert.deepEqual(
    [
      ...targetRing(
        [3, 2, 1, 4],
        [
          { player1id: 1, player2id: 2 },
          { player1id: 2, player2id: 3 },
        ]
      ),
    ],
    [
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 1],
    ]
  );
  assert.throws(
    () =>
      targetRing(
        [1, 2, 3],
        [
          { player1id: 1, player2id: 2 },
          { player1id: 2, player2id: 1 },
        ]
      ),
    /cycle/
  );
  assert.throws(() => targetRing([1], []), /at least two/i);
});

test('kill reports require a past timestamp and a campus map pin', () => {
  const report = {
    date: '2027-02-01T05:30:00Z',
    lat: campusBounds.top,
    lng: campusBounds.left,
    verificationName: 'Student Name',
    victimId: '2',
    mode: 'standard',
  };
  const now = Date.parse('2027-02-01T06:00:00Z');
  assert.equal(parseKillReport(report, now).victimId, 2);
  assert.throws(() => parseKillReport({ ...report, lat: 0 }, now), /campus/);
  assert.throws(
    () => parseKillReport({ ...report, date: '2027-02-02' }, now),
    /date/
  );
  assert.throws(
    () => parseKillReport({ ...report, victimId: '2x' }, now),
    /target/
  );
});
