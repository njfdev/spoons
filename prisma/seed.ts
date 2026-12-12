import 'dotenv/config';
import prisma from '../lib/prisma';

async function main() {
  await prisma.gameConfiguration.createMany({
    data: [
      { key: 'status', value: 'PREGAME' },
      { key: 'sign_ups_open', value: 'no' },
      { key: 'show_real_names', value: 'false' },
      { key: 'ffa', value: 'false' },
      { key: 'round', value: '1' },
    ],
    skipDuplicates: true,
  });
}

main()
  .catch((error) => {
    console.error('Could not initialize game settings.', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
