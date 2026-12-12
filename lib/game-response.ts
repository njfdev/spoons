import { GameError } from './game-rules';

export function gameFailure(error: unknown) {
  if (error instanceof GameError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  console.error(
    'Game operation failed',
    error instanceof Error ? error.name : 'Unknown error'
  );
  return Response.json(
    { error: 'The game service could not complete this request.' },
    { status: 500 }
  );
}

export function requireSameSite(request: Request) {
  const origin = request.headers.get('origin');
  const source = request.headers.get('sec-fetch-site');
  const expectedOrigin = process.env.NEXTAUTH_URL
    ? new URL(process.env.NEXTAUTH_URL).origin
    : new URL(request.url).origin;
  if (
    (origin && origin !== expectedOrigin) ||
    source === 'cross-site' ||
    source === 'same-site'
  ) {
    throw new GameError('Cross-site game requests are unavailable.', 403);
  }
}

export async function readGameBody(
  request: Request
): Promise<Record<string, unknown>> {
  requireSameSite(request);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new GameError('Enter a valid request body.');
  }
  return body;
}

export function readGameId(value: unknown): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 2147483647
  ) {
    throw new GameError('Select a valid record.');
  }
  return value;
}
