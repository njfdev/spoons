export const campusBounds = {
  right: -78.91885945368958,
  left: -78.92249652911377,
  top: 36.02159666152667,
  bottom: 36.017214435989516,
};

export const FFA_COOLDOWN_MS = 15 * 60 * 1000;

export class GameError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
  }
}

export function isFfaEnabled(value: string | undefined) {
  return value === 'true';
}

export function isCampusPin(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    lat >= campusBounds.bottom &&
    lat <= campusBounds.top &&
    lng >= campusBounds.left &&
    lng <= campusBounds.right
  );
}

export interface SubmitKillPayload {
  date: Date;
  lat: number;
  lng: number;
  verificationName: string;
  victimId: string | null;
  mode: 'standard' | 'ffa';
}

export function parseKillReport(payload: unknown, now: number) {
  if (!payload || typeof payload !== 'object')
    throw new GameError('Invalid report.');
  const { date, lat, lng, verificationName, victimId, mode } =
    payload as Record<string, unknown>;
  const reportedAt = typeof date === 'string' ? Date.parse(date) : NaN;
  if (!Number.isFinite(reportedAt) || reportedAt > now) {
    throw new GameError('Choose a valid elimination date and time.');
  }
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !isCampusPin(lat, lng)
  ) {
    throw new GameError('Choose an elimination location on campus.');
  }
  if (typeof verificationName !== 'string' || verificationName.length > 120) {
    throw new GameError('Enter a valid verification name.');
  }
  const id =
    typeof victimId === 'string' && /^[1-9]\d*$/.test(victimId)
      ? Number(victimId)
      : NaN;
  if (!Number.isInteger(id) || id > 2147483647) {
    throw new GameError('Choose a valid target.');
  }

  if (mode !== 'standard' && mode !== 'ffa')
    throw new GameError('Invalid game mode.');

  return {
    mode,
    killedAt: new Date(reportedAt),
    lat,
    lng,
    verificationName: verificationName.trim().toLowerCase(),
    victimId: id,
  };
}

interface AssignmentRule {
  player1id: number;
  player2id: number;
}

export function targetRing(players: number[], rules: AssignmentRule[]) {
  if (players.length < 2) {
    throw new GameError(
      'At least two players are required for target assignment.'
    );
  }

  const roster = new Set(players);
  const next = new Map<number, number>();
  const predecessors = new Set<number>();
  for (const { player1id, player2id } of rules) {
    if (
      !roster.has(player1id) ||
      !roster.has(player2id) ||
      player1id === player2id
    ) {
      throw new GameError(
        'Target rules must reference two different participating players.'
      );
    }
    if (next.get(player1id) === player2id) continue;
    if (next.has(player1id) || predecessors.has(player2id)) {
      throw new GameError('Some target rules conflict with each other.');
    }
    next.set(player1id, player2id);
    predecessors.add(player2id);
  }

  const ordered: number[] = [];
  for (const player of players) {
    if (predecessors.has(player)) continue;
    let current: number | undefined = player;
    while (current !== undefined) {
      ordered.push(current);
      current = next.get(current);
    }
  }
  if (ordered.length === 0) {
    let current = players[0];
    do {
      ordered.push(current);
      current = next.get(current)!;
    } while (current !== players[0]);
  }
  if (ordered.length !== players.length) {
    throw new GameError('A target rule cycle separates part of the roster.');
  }
  return new Map(
    ordered.map((player, index) => [
      player,
      ordered[(index + 1) % ordered.length],
    ])
  );
}
