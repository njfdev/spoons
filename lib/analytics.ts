type Event =
  | 'registration_completed'
  | 'elimination_submitted'
  | 'elimination_contested';

export function trackGameEvent(
  event: Event,
  data?: { mode: 'standard' | 'ffa' }
) {
  const umami = (
    window as Window & {
      umami?: {
        track: (name: Event, data?: { mode: 'standard' | 'ffa' }) => unknown;
      };
    }
  ).umami;

  // Analytics is optional and must never affect a completed game action.
  try {
    void Promise.resolve(umami?.track(event, data)).catch(() => {});
  } catch {}
}
