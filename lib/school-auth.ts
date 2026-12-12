export function schoolEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return /^[^@\s]+@ncssm\.edu$/.test(email) ? email : null;
}

export function isSiteAdmin(email: string) {
  return (process.env.SPOONS_ADMIN_EMAILS ?? '')
    .split(',')
    .some((entry) => schoolEmail(entry) === email);
}

export function schoolIdentity(google?: {
  email?: unknown;
  email_verified?: unknown;
  hd?: unknown;
  sub?: unknown;
}) {
  const email = schoolEmail(google?.email);
  if (
    !email ||
    google?.email_verified !== true ||
    google.hd !== 'ncssm.edu' ||
    typeof google.sub !== 'string' ||
    !google.sub
  ) {
    return null;
  }
  return { email, subject: google.sub };
}
