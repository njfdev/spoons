import prisma from './prisma';
import type { Prisma } from '../prisma/generated/prisma/client';
import {
  FFA_COOLDOWN_MS,
  GameError,
  isFfaEnabled,
  parseKillReport,
  targetRing,
} from './game-rules';

export const SEASON = 2027;
type Db = Prisma.TransactionClient;

export async function getGame(db: Db = prisma) {
  const config = new Map(
    (await db.gameConfiguration.findMany()).map(({ key, value }) => [
      key,
      value,
    ])
  );
  return {
    status: config.get('status') ?? 'PREGAME',
    ffa: isFfaEnabled(config.get('ffa')),
    round: Number(config.get('round') ?? '1'),
    startedAt: config.get('started_at') ?? null,
    showRealNames: config.get('show_real_names') === 'true',
    signUpsOpen: config.get('sign_ups_open') === 'yes',
  };
}

export function gameTransaction<T>(operation: (db: Db) => Promise<T>) {
  return prisma.$transaction(
    async (db) => {
      // Keep phase changes, assignments, roster changes, and elimination writes in order.
      await db.$queryRaw`SELECT pg_advisory_xact_lock(7260427)::text`;
      return operation(db);
    },
    { timeout: 20_000 }
  );
}

export function setGameValue(db: Db, key: string, value: string) {
  return db.gameConfiguration.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

export async function requirePregame(db: Db) {
  if ((await getGame(db)).status !== 'PREGAME') {
    throw new GameError(
      'Target and roster changes are available before the game starts.',
      409
    );
  }
}

function shuffle(players: number[]) {
  for (let index = players.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [players[index], players[swap]] = [players[swap], players[index]];
  }
  return players;
}

export async function assignTargets(db: Db, reuseExisting = false) {
  const players = await db.user.findMany({
    where: { gamemaster: false, killed: false },
    select: { id: true, currentTarget: true },
    orderBy: { id: 'asc' },
  });
  const rules = await db.targetRules.findMany({ where: { type: 0 } });
  const ring = targetRing(shuffle(players.map(({ id }) => id)), rules);

  if (reuseExisting) {
    const targets = new Map(
      players.map(({ id, currentTarget }) => [id, Number(currentTarget)])
    );
    const visited = new Set<number>();
    const first = players[0].id;
    let current: number | undefined = first;
    while (current !== undefined && !visited.has(current)) {
      visited.add(current);
      current = targets.get(current);
    }
    if (
      current === first &&
      visited.size === players.length &&
      rules.every((rule) => targets.get(rule.player1id) === rule.player2id)
    ) {
      return players.map(({ id }) => id);
    }
  }

  for (const [id, target] of ring) {
    await db.user.update({
      where: { id },
      data: { currentTarget: String(target) },
    });
  }
  return players.map(({ id }) => id);
}

export async function updateGame(db: Db, change: Record<string, unknown>) {
  const game = await getGame(db);
  if (change.state === 'RUNNING' && game.status === 'PREGAME') {
    const playerIds = await assignTargets(db, true);
    const startedAt = new Date();
    await db.gameRound.create({
      data: { season: SEASON, round: game.round, startedAt, playerIds },
    });
    await setGameValue(db, 'sign_ups_open', 'no');
    await setGameValue(db, 'ffa', 'false');
    await setGameValue(db, 'started_at', startedAt.toISOString());
    await setGameValue(db, 'status', 'RUNNING');
  } else if (change.state === 'POSTGAME' && game.status === 'RUNNING') {
    await db.gameRound.update({
      where: { season_round: { season: SEASON, round: game.round } },
      data: { endedAt: new Date() },
    });
    await setGameValue(db, 'status', 'POSTGAME');
  } else if (change.state === 'PREGAME' && game.status === 'POSTGAME') {
    const openDisputes = await db.kill.count({
      where: { ...roundFilter(game.round), contest: true, approved: false },
    });
    if (openDisputes)
      throw new GameError(
        'Resolve contested reports before archiving the round.',
        409
      );
    await db.user.updateMany({
      data: {
        currentTarget: null,
        killed: false,
        killedBy: null,
        totalKills: 0,
        previousKills: [],
      },
    });
    await setGameValue(db, 'round', String(game.round + 1));
    await setGameValue(db, 'ffa', 'false');
    await setGameValue(db, 'started_at', '');
    await setGameValue(db, 'status', 'PREGAME');
  } else if (change.ffa === true && game.status === 'RUNNING') {
    if (!game.ffa) {
      await db.gameRound.update({
        where: { season_round: { season: SEASON, round: game.round } },
        data: { ffaStartedAt: new Date() },
      });
      await setGameValue(db, 'ffa', 'true');
    }
  } else if (
    typeof change.signUpsOpen === 'boolean' &&
    game.status === 'PREGAME'
  ) {
    await setGameValue(db, 'sign_ups_open', change.signUpsOpen ? 'yes' : 'no');
  } else if (typeof change.showRealNames === 'boolean') {
    await setGameValue(db, 'show_real_names', String(change.showRealNames));
  } else {
    throw new GameError(
      'That change is unavailable in the current game phase.',
      409
    );
  }
  return getGame(db);
}

export function roundFilter(round: number) {
  return { season: SEASON, round, revertedAt: null };
}

export async function submitElimination(
  db: Db,
  playerId: number,
  payload: unknown
) {
  const now = Date.now();
  const report = parseKillReport(payload, now);
  const game = await getGame(db);
  if (game.status !== 'RUNNING')
    throw new GameError('The game is not running.', 409);
  if (report.mode !== (game.ffa ? 'ffa' : 'standard')) {
    throw new GameError(
      'The game mode has changed. Refresh your target and try again.',
      409
    );
  }
  if (game.startedAt && report.killedAt < new Date(game.startedAt)) {
    throw new GameError('Choose a time after the round started.');
  }

  const player = await db.user.findUnique({ where: { id: playerId } });
  if (!player || player.gamemaster || player.killed) {
    throw new GameError('Only active players can report an elimination.', 403);
  }

  if (game.ffa) {
    const round = await db.gameRound.findUnique({
      where: { season_round: { season: SEASON, round: game.round } },
      select: { ffaStartedAt: true },
    });
    if (round?.ffaStartedAt && report.killedAt < round.ffaStartedAt) {
      throw new GameError('Choose a time after free-for-all started.');
    }
    const previous = await db.kill.findFirst({
      where: { ...roundFilter(game.round), killerId: player.id },
      orderBy: { createdAt: 'desc' },
    });
    if (previous && now - previous.createdAt.getTime() < FFA_COOLDOWN_MS) {
      throw new GameError(
        'Wait 15 minutes between elimination reports in free-for-all.',
        429
      );
    }
  }

  const victimId = game.ffa ? report.victimId : Number(player.currentTarget);
  if (!victimId || victimId === playerId || report.victimId !== victimId) {
    throw new GameError('Choose an eligible target.', 409);
  }
  const victim = await db.user.findUnique({ where: { id: victimId } });
  if (!victim || victim.gamemaster || victim.killed) {
    throw new GameError('This target is no longer eligible.', 409);
  }

  let nextTargetId: number | null = null;
  if (!game.ffa) {
    const successor = victim.currentTarget
      ? await db.user.findUnique({
          where: { id: Number(victim.currentTarget) },
        })
      : null;
    if (!successor || successor.killed || successor.gamemaster) {
      throw new GameError('The target chain needs a gamemaster review.', 409);
    }
    const expectedName =
      `${successor.firstName.trim()} ${successor.lastName.trim()}`.toLowerCase();
    if (report.verificationName !== expectedName) {
      throw new GameError('The verification name is incorrect.', 403);
    }
    nextTargetId = successor.id === player.id ? null : successor.id;
  }

  await db.kill.create({
    data: {
      season: SEASON,
      round: game.round,
      mode: game.ffa ? 'ffa' : 'standard',
      killerId: player.id,
      victimId,
      killedAt: report.killedAt,
      lat: report.lat,
      long: report.lng,
      nextTargetId,
    },
  });
  await db.user.update({
    where: { id: victimId },
    data: { killed: true, killedBy: String(player.id) },
  });
  await db.user.update({
    where: { id: player.id },
    data: {
      totalKills: { increment: 1 },
      ...(game.ffa
        ? {}
        : {
            currentTarget: nextTargetId === null ? null : String(nextTargetId),
          }),
    },
  });
}

export async function resolveElimination(
  db: Db,
  action: 'approve' | 'contest' | 'revert',
  match: { id: number; victimId?: number } | { victimId: number },
  moderator?: { id?: number; role: 'admin' | 'gamemaster' }
) {
  const game = await getGame(db);
  if (game.status === 'PREGAME')
    throw new GameError('There is no active round to review.', 409);
  const kill = await db.kill.findFirst({
    where: { ...roundFilter(game.round), ...match },
    include: { killer: true, victim: true },
  });
  if (!kill) throw new GameError('Elimination report not found.', 404);
  const now = new Date();

  if (action === 'contest') {
    if (kill.approved)
      throw new GameError('This report has already been approved.', 409);
    await db.kill.update({
      where: { id: kill.id },
      data: { contest: true, contestedAt: kill.contestedAt ?? now },
    });
  } else if (action === 'approve') {
    if (kill.approved) return;
    await db.kill.update({
      where: { id: kill.id },
      data: {
        approved: true,
        contest: false,
        approvedAt: kill.approvedAt ?? now,
        resolvedById: moderator?.id ?? null,
        resolvedByRole: moderator?.role ?? 'victim',
      },
    });
  } else {
    if (kill.mode === 'standard' && !game.ffa) {
      const expectedTarget =
        kill.nextTargetId === null ? null : String(kill.nextTargetId);
      if (kill.killer.killed || kill.killer.currentTarget !== expectedTarget) {
        throw new GameError(
          'Revert later eliminations in this target chain first.',
          409
        );
      }
      await db.user.update({
        where: { id: kill.killerId },
        data: { currentTarget: String(kill.victimId) },
      });
    }
    await db.user.update({
      where: { id: kill.victimId },
      data: { killed: false, killedBy: null },
    });
    await db.user.update({
      where: { id: kill.killerId },
      data: { totalKills: Math.max(0, kill.killer.totalKills - 1) },
    });
    await db.kill.update({
      where: { id: kill.id },
      data: {
        revertedAt: now,
        contest: false,
        resolvedById: moderator?.id ?? null,
        resolvedByRole: moderator?.role ?? null,
      },
    });
  }
}
