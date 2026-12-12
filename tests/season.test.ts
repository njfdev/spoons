import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCountdown, SEASON_START } from '../lib/season';

test('the season starts at midnight Eastern on February 1', () => {
  assert.equal(
    new Date(SEASON_START).toISOString(),
    '2027-02-01T05:00:00.000Z'
  );
});

test('the countdown rounds up partial seconds and does not go below zero', () => {
  assert.deepEqual(getCountdown(SEASON_START - 90_061_001), {
    days: 1,
    hours: 1,
    minutes: 1,
    seconds: 2,
  });
  assert.deepEqual(getCountdown(SEASON_START - 1), {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 1,
  });
  assert.equal(getCountdown(SEASON_START), null);
  assert.equal(getCountdown(SEASON_START + 1000), null);
});
