// Тестовые замеры нормативов для локального dev-аккаунта.
// Только для локальной разработки: пересоздаёт замеры пользователя local-dev-user.
// Запуск: npm run db:local:seed:test-standards
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const DEV_TELEGRAM_ID = 'local-dev-user';

// Значения в «человеческих» единицах (кг, см, сек, повторы)
const attempts: { id: string; date: string; values: Record<string, number> }[] = [
  {
    id: 'seed-attempt-2026-11',
    date: '2026-11-16T10:00:00.000Z',
    values: {
      deadHangLeft: 37, deadHangRight: 23,
      pinchLeft: 18, pinchRight: 16.5,
      hang7sec: 12.5, hang7to3: 6,
      weightedPullUps: 10, pushUps: 25, pullUps: 9,
      plank: 90, hang: 45, jump: 42,
      boxSplit: 28, KneeToWall: 11, shoulderMob: 14,
    },
  },
  {
    id: 'seed-attempt-2026-12',
    date: '2026-12-05T10:00:00.000Z',
    values: {
      deadHangLeft: 38.5, deadHangRight: 26,
      pinchLeft: 19, pinchRight: 18,
      hang7sec: 15, hang7to3: 7,
      weightedPullUps: 12.5, pushUps: 28, pullUps: 10,
      plank: 105, hang: 50, jump: 44,
      boxSplit: 26, KneeToWall: 12, shoulderMob: 12,
    },
  },
];

// Как в standards.service.ts: кг хранятся в граммах, см — в мм
const storageFactor = (unit: string) => (unit === 'kg' ? 1000 : unit === 'cm' || unit === 'sm' ? 10 : 1);

async function main() {
  const user = await prisma.user.findFirst({
    where: { identities: { some: { provider: 'telegram', providerId: DEV_TELEGRAM_ID } } },
  });
  if (!user) throw new Error(`Нет пользователя ${DEV_TELEGRAM_ID}: сначала войди через dev-логин.`);

  const units = new Map((await prisma.standard.findMany()).map((s) => [s.id, s.unit]));

  const old = await prisma.standardsAttempt.findMany({ where: { userId: user.id }, select: { id: true } });
  const oldIds = old.map((a) => a.id);
  await prisma.standardAttemptValue.deleteMany({ where: { attemptId: { in: oldIds } } });
  await prisma.standardsAttempt.deleteMany({ where: { id: { in: oldIds } } });

  for (const attempt of attempts) {
    await prisma.standardsAttempt.create({
      data: {
        id: attempt.id,
        date: new Date(attempt.date),
        status: 'completed',
        userId: user.id,
        values: {
          create: Object.entries(attempt.values)
            .filter(([standardId]) => units.has(standardId))
            .map(([standardId, value]) => ({
              standardId,
              value: Math.round(value * storageFactor(units.get(standardId)!)),
            })),
        },
      },
    });
  }

  console.log(`Готово: удалено замеров ${oldIds.length}, создано ${attempts.length} для «${user.firstName}».`);
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
