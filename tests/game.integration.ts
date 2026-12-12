import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  gameTransaction,
  getGame,
  resolveElimination,
  submitElimination,
  updateGame,
} from '../lib/game';
import prisma from '../lib/prisma';

test('fresh round, concurrent reports, disputes, FFA, and archived reset', async () => {
  // This suite owns the database and expects the checked-in migrations on a fresh database.
  const url = new URL(
    process.env.DATABASE_URL ?? 'postgresql://localhost/invalid'
  );
  assert.equal(url.pathname, '/spoons_testing');
  assert.equal(await prisma.user.count(), 0);

  try {
    const [ada, ben, cal, dee] = await Promise.all(
      ['Ada', 'Ben', 'Cal', 'Dee'].map((name) =>
        prisma.user.create({
          data: {
            firstName: name,
            lastName: 'Player',
            nickname: name,
            email: `${name.toLowerCase()}@ncssm.edu`,
            hallId: '1H',
            grade: 'J',
            phone: '5550000000',
          },
        })
      )
    );
    const report = (
      victimId: number,
      verificationName: string,
      mode = 'standard'
    ) => ({
      date: new Date().toISOString(),
      lat: 36.01895,
      lng: -78.920737,
      victimId: String(victimId),
      verificationName,
      mode,
    });

    assert.equal((await getGame()).signUpsOpen, false);
    await assert.rejects(
      gameTransaction((db) => updateGame(db, { ffa: true })),
      /current game phase/
    );
    await assert.rejects(
      gameTransaction((db) =>
        submitElimination(db, ada.id, report(ben.id, 'Cal Player'))
      ),
      /not running/
    );

    await prisma.targetRules.createMany({
      data: [
        { type: 0, player1id: ada.id, player2id: ben.id },
        { type: 0, player1id: ben.id, player2id: cal.id },
        { type: 0, player1id: cal.id, player2id: dee.id },
      ],
    });
    const started = await gameTransaction((db) =>
      updateGame(db, { state: 'RUNNING' })
    );
    assert.equal(started.ffa, false);
    assert.equal(
      (await prisma.gameRound.findFirstOrThrow()).playerIds.length,
      4
    );
    const firstReport = report(ben.id, 'Cal Player');
    const duplicate = await Promise.allSettled([
      gameTransaction((db) => submitElimination(db, ada.id, firstReport)),
      gameTransaction((db) => submitElimination(db, ada.id, firstReport)),
    ]);
    assert.equal(
      duplicate.filter((result) => result.status === 'fulfilled').length,
      1
    );
    const first = await prisma.kill.findFirstOrThrow();
    assert.equal(first.victimId, ben.id);
    assert.equal(first.lat, 36.01895);
    assert.equal(first.mode, 'standard');

    await gameTransaction((db) =>
      resolveElimination(db, 'contest', { victimId: ben.id })
    );
    await gameTransaction((db) =>
      resolveElimination(
        db,
        'approve',
        { id: first.id },
        { id: dee.id, role: 'gamemaster' }
      )
    );
    const reviewed = await prisma.kill.findUniqueOrThrow({
      where: { id: first.id },
    });
    assert.equal(reviewed.approved, true);
    assert.equal(reviewed.contest, false);
    assert.ok(reviewed.contestedAt && reviewed.approvedAt);

    await gameTransaction((db) =>
      submitElimination(db, ada.id, report(cal.id, 'Dee Player'))
    );
    await assert.rejects(
      gameTransaction((db) =>
        resolveElimination(db, 'revert', { id: first.id })
      ),
      /later eliminations/
    );
    await gameTransaction((db) =>
      resolveElimination(db, 'revert', { victimId: cal.id })
    );
    await gameTransaction((db) =>
      resolveElimination(db, 'revert', { id: first.id })
    );
    const restored = await prisma.user.findUniqueOrThrow({
      where: { id: ada.id },
    });
    assert.equal(restored.currentTarget, String(ben.id));
    assert.equal(restored.totalKills, 0);
    assert.equal(
      await prisma.kill.count({ where: { revertedAt: { not: null } } }),
      2
    );

    await gameTransaction((db) => updateGame(db, { ffa: true }));
    await assert.rejects(
      gameTransaction((db) => submitElimination(db, ada.id, firstReport)),
      /mode has changed/
    );
    await gameTransaction((db) =>
      submitElimination(db, ada.id, report(dee.id, '', 'ffa'))
    );
    await assert.rejects(
      gameTransaction((db) =>
        submitElimination(db, ada.id, report(cal.id, '', 'ffa'))
      ),
      /15 minutes/
    );

    await gameTransaction((db) =>
      submitElimination(db, cal.id, report(ben.id, '', 'ffa'))
    );
    await assert.rejects(
      gameTransaction((db) =>
        resolveElimination(db, 'contest', { id: first.id, victimId: ben.id })
      ),
      /report not found/
    );
    await gameTransaction((db) => updateGame(db, { state: 'POSTGAME' }));
    await assert.rejects(
      gameTransaction((db) =>
        submitElimination(db, ben.id, report(cal.id, '', 'ffa'))
      ),
      /not running/
    );
    const last = await prisma.kill.findFirstOrThrow({
      where: { mode: 'ffa', victimId: dee.id },
    });
    await gameTransaction((db) =>
      resolveElimination(db, 'contest', { id: last.id, victimId: dee.id })
    );
    await assert.rejects(
      gameTransaction((db) => updateGame(db, { state: 'PREGAME' })),
      /Resolve contested reports/
    );
    await gameTransaction((db) =>
      resolveElimination(db, 'approve', { id: last.id }, { role: 'admin' })
    );
    assert.equal(
      (await prisma.kill.findUniqueOrThrow({ where: { id: last.id } }))
        .resolvedByRole,
      'admin'
    );
    const reset = await gameTransaction((db) =>
      updateGame(db, { state: 'PREGAME' })
    );
    assert.equal(reset.round, 2);
    assert.equal(reset.ffa, false);
    assert.equal(await prisma.user.count({ where: { killed: true } }), 0);
    assert.equal(await prisma.kill.count(), 4);
    const archived = await prisma.gameRound.findFirstOrThrow();
    assert.ok(archived.endedAt && archived.ffaStartedAt);
  } finally {
    await prisma.$disconnect();
  }
});
