import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const standards = [
  { id: 'deadHangLeft', name: 'Dead hang L', unit: 'kg' },
  { id: 'deadHangRight', name: 'Dead hang R', unit: 'kg' },
  { id: 'pinchLeft', name: 'Pinch L', unit: 'kg' },
  { id: 'pinchRight', name: 'Pinch R', unit: 'kg' },
  { id: 'hang7sec', name: 'Hang 7 seconds', unit: 'kg' },
  { id: 'hang7to3', name: 'Hang 7x3', unit: 'rep' },
  { id: 'weightedPullUps', name: 'Weighted pull ups', unit: 'kg' },
  { id: 'pushUps', name: 'Push ups', unit: 'rep' },
  { id: 'plank', name: 'Plank/Hold', unit: 'sec' },
  { id: 'jump', name: 'Jump', unit: 'cm' },
  { id: 'hang', name: 'Hang', unit: 'sec' },
  { id: 'pullUps', name: 'Pull ups', unit: 'rep' },
  { id: 'boxSplit', name: 'Box split', unit: 'cm' },
  { id: 'KneeToWall', name: 'Knee to wall', unit: 'cm' },
  { id: 'shoulderMob', name: 'Shoulder mobility', unit: 'cm' },
];

const timers = [
  { name: 'Тренировка 1', prep: 5, work: 7, rest: 3, cycles: 3, sets: 2, restBetweenSets: 15 },
  { name: 'Тренировка 2', prep: 10, work: 7, rest: 3, cycles: 12, sets: 3, restBetweenSets: 180 },
  { name: 'Тренировка 3', prep: 10, work: 40, rest: 20, cycles: 3, sets: 3, restBetweenSets: 240 },
];

const exercises = [
  {
    id: 'halfCrimp20', category: 'FINGERS_CAMPUS', name: '20% Халф кримп',
    description: 'Жим кистью из открытого в закрытый хват. Нагрузка рассчитывается от норматива Dead Hang.',
    workSeconds: 30, restSeconds: 10, cycles: 6, sets: 2, restBetweenSets: 120,
    loadPercent: 20, loadStandardLeft: 'deadHangLeft', loadStandardRight: 'deadHangRight',
    edgeSizeMm: '20–25', sortOrder: 1,
  },
  {
    id: 'halfCrimp50', category: 'FINGERS_CAMPUS', name: '50% Халф кримп',
    description: 'Нагрузка рассчитывается от норматива Dead Hang.',
    workSeconds: 7, restSeconds: 5, cycles: 16, sets: 3, restBetweenSets: 120,
    loadPercent: 50, loadStandardLeft: 'deadHangLeft', loadStandardRight: 'deadHangRight',
    edgeSizeMm: '20', sortOrder: 2,
  },
  {
    id: 'halfCrimp70', category: 'FINGERS_CAMPUS', name: '70% Халф кримп',
    description: 'Нагрузка рассчитывается от норматива Dead Hang.',
    workSeconds: 5, restSeconds: 5, cycles: 12, sets: 2, restBetweenSets: 180,
    loadPercent: 70, loadStandardLeft: 'deadHangLeft', loadStandardRight: 'deadHangRight',
    edgeSizeMm: '20', sortOrder: 3,
  },
  {
    id: 'passivesPinchCampus', category: 'FINGERS_CAMPUS', name: 'Пассивы + 50% щипки',
    description: 'Пассивы на кампусе: переход с 80 мм на 110 мм, с опорой ногой на планку.',
    workSeconds: 7, restSeconds: 12, cycles: 6, sets: 2, restBetweenSets: 180,
    edgeSizeMm: '80 → 110', footSupport: 'С опорой ногой на планку', sortOrder: 4,
  },
  {
    id: 'pinch50', category: 'FINGERS_CAMPUS', name: '50% щипки',
    description: 'Щипок 5 см. Нагрузка рассчитывается от норматива Pinch.',
    workSeconds: 7, restSeconds: 5, cycles: 12, sets: 2, restBetweenSets: 180,
    loadPercent: 50, loadStandardLeft: 'pinchLeft', loadStandardRight: 'pinchRight',
    edgeSizeMm: '50', sortOrder: 5,
  },
  {
    id: 'campusSequential', category: 'FINGERS_CAMPUS', name: 'Кампус: поочерёдные перехваты',
    description: '1–4(5) из флага или прямым перехватом. По одному перехвату за раз, 5 раз на каждую руку.',
    repetitions: '5 раз на каждую руку', restBetweenSets: 120, restBetweenSetsMax: 180,
    edgeSizeMm: '25, 80, 110', footSupport: 'С опорой ногами на планку', sortOrder: 6,
  },
  {
    id: 'campusBothHands', category: 'FINGERS_CAMPUS', name: 'Кампус: 1–3–4(5) двумя руками',
    description: 'Обе руки одновременно, старт с двух ног.',
    restBetweenSets: 120, restBetweenSetsMax: 180, edgeSizeMm: '25, 80, 110',
    footSupport: 'С двух ног', sortOrder: 7,
  },
  {
    id: 'campusMatch', category: 'FINGERS_CAMPUS', name: 'Кампус: прямой перехват 1–4(5)',
    description: 'Прямой перехват, старт с двух ног.',
    restBetweenSets: 120, restBetweenSetsMax: 180, edgeSizeMm: '25, 80, 110',
    footSupport: 'С двух ног', sortOrder: 8,
  },
];

async function main() {
  for (const standard of standards) {
    await prisma.standard.upsert({
      where: { id: standard.id },
      create: standard,
      update: { name: standard.name, unit: standard.unit },
    });
  }

  for (const exercise of exercises) {
    await prisma.exercise.upsert({
      where: { id: exercise.id },
      create: exercise,
      update: exercise,
    });
  }

  const users = await prisma.user.findMany({ select: { id: true } });
  for (const user of users) {
    if (await prisma.timer.count({ where: { userId: user.id } }) === 0) {
      await prisma.timer.createMany({
        data: timers.map((timer) => ({ ...timer, userId: user.id })),
      });
    }
  }
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
