import 'dotenv/config';
import prisma from '../lib/prisma';
import { gameTransaction, requirePregame } from '../lib/game';
import { schoolEmail } from '../lib/school-auth';

async function main() {
  const email = schoolEmail(process.argv[2]);
  if (!email)
    throw new Error('Usage: npm run make-gamemaster -- user@ncssm.edu');

  await gameTransaction(async (db) => {
    await requirePregame(db);
    const player = await db.user.findUnique({ where: { email } });
    if (!player)
      throw new Error('Create the player account before granting access.');
    if (
      await db.targetRules.count({
        where: { OR: [{ player1id: player.id }, { player2id: player.id }] },
      })
    )
      throw new Error('Remove target rules involving this player first.');
    await db.user.update({
      where: { email },
      data: { gamemaster: true, currentTarget: null },
    });
  });
  console.log(`Gamemaster access granted to ${email}.`);
}

main()
  .catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
