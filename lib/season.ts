export const SEASON_START_ISO = '2027-02-01T00:00:00-05:00';
export const SEASON_START = Date.parse(SEASON_START_ISO);

export function getCountdown(now: number) {
  const secondsLeft = Math.ceil((SEASON_START - now) / 1000);
  if (secondsLeft <= 0) return null;

  return {
    days: Math.floor(secondsLeft / 86400),
    hours: Math.floor(secondsLeft / 3600) % 24,
    minutes: Math.floor(secondsLeft / 60) % 60,
    seconds: secondsLeft % 60,
  };
}
