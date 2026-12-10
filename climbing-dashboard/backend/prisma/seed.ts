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

const removedExerciseIds = ['crane', 'karate', 'sunCircles', 'farmerWalk', 'hammerCurl', 'narutoRaise', 'roses', 'blocks'];

const exercises = [
  {
    id: 'halfCrimp20', format: 'TIMER', withWeight: true, category: 'FINGERS_CAMPUS', name: '20% Халф кримп',
    description: 'Жим кистью из открытого в закрытый хват. Нагрузка рассчитывается от норматива Dead Hang.',
    workSeconds: 30, restSeconds: 10, cycles: 6, sets: 2, restBetweenSets: 120,
    loadPercent: 20, loadStandardLeft: 'deadHangLeft', loadStandardRight: 'deadHangRight',
    edgeSizeMm: '20–25', sortOrder: 1,
  },
  {
    id: 'halfCrimp50', format: 'TIMER', withWeight: true, category: 'FINGERS_CAMPUS', name: '50% Халф кримп',
    description: 'Нагрузка рассчитывается от норматива Dead Hang.',
    workSeconds: 7, restSeconds: 5, cycles: 16, sets: 3, restBetweenSets: 120,
    loadPercent: 50, loadStandardLeft: 'deadHangLeft', loadStandardRight: 'deadHangRight',
    edgeSizeMm: '20', sortOrder: 2,
  },
  {
    id: 'halfCrimp70', format: 'TIMER', withWeight: true, category: 'FINGERS_CAMPUS', name: '70% Халф кримп',
    description: 'Нагрузка рассчитывается от норматива Dead Hang.',
    workSeconds: 5, restSeconds: 5, cycles: 12, sets: 2, restBetweenSets: 180,
    loadPercent: 70, loadStandardLeft: 'deadHangLeft', loadStandardRight: 'deadHangRight',
    edgeSizeMm: '20', sortOrder: 3,
  },
  {
    id: 'passivesPinchCampus', format: 'TIMER', withWeight: false, category: 'FINGERS_CAMPUS', name: 'Пассивы + 50% щипки',
    description: 'Пассивы на кампусе: переход с 80 мм на 110 мм, с опорой ногой на планку.',
    workSeconds: 7, restSeconds: 12, cycles: 6, sets: 2, restBetweenSets: 180,
    edgeSizeMm: '80 → 110', footSupport: 'С опорой ногой на планку', sortOrder: 4,
  },
  {
    id: 'pinch50', format: 'TIMER', withWeight: true, category: 'FINGERS_CAMPUS', name: '50% щипки',
    description: 'Щипок 5 см. Нагрузка рассчитывается от норматива Pinch.',
    workSeconds: 7, restSeconds: 5, cycles: 12, sets: 2, restBetweenSets: 180,
    loadPercent: 50, loadStandardLeft: 'pinchLeft', loadStandardRight: 'pinchRight',
    edgeSizeMm: '50', sortOrder: 5,
  },
  {
    id: 'campusSequential', format: 'REPS', withWeight: false, category: 'FINGERS_CAMPUS', name: 'Кампус: поочерёдные перехваты',
    description: '1–4(5) из флага или прямым перехватом. По одному перехвату за раз, 5 раз на каждую руку.',
    repetitions: '5 раз на каждую руку', restBetweenSets: 120, restBetweenSetsMax: 180,
    edgeSizeMm: '25, 80, 110', footSupport: 'С опорой ногами на планку', sortOrder: 6,
  },
  {
    id: 'campusBothHands', format: 'REPS', withWeight: false, category: 'FINGERS_CAMPUS', name: 'Кампус: 1–3–4(5) двумя руками',
    description: 'Обе руки одновременно, старт с двух ног.',
    restBetweenSets: 120, restBetweenSetsMax: 180, edgeSizeMm: '25, 80, 110',
    footSupport: 'С двух ног', sortOrder: 7,
  },
  {
    id: 'campusMatch', format: 'REPS', withWeight: false, category: 'FINGERS_CAMPUS', name: 'Кампус: прямой перехват 1–4(5)',
    description: 'Прямой перехват, старт с двух ног.',
    restBetweenSets: 120, restBetweenSetsMax: 180, edgeSizeMm: '25, 80, 110',
    footSupport: 'С двух ног', sortOrder: 8,
  },
  // UPPER
  { id: 'bicepsCurlReverse', format: 'REPS', withWeight: true, category: 'UPPER', name: 'Подъём штанги на бицепс, тыльной стороной к себе', sortOrder: 1 },
  { id: 'bicepsCurl', format: 'REPS', withWeight: true, category: 'UPPER', name: 'Подъём штанги на бицепс, ладонью к себе', sortOrder: 2 },
  { id: 'dumbbellShoulderPress', format: 'REPS', withWeight: true, category: 'UPPER', name: 'Жим гантели от плеча', sortOrder: 3 },
  { id: 'frontLateralDeltRaise', format: 'REPS', withWeight: true, category: 'UPPER', name: 'Подъём гантели на переднюю и среднюю дельты', sortOrder: 4 },
  { id: 'rearDeltRaise', format: 'REPS', withWeight: true, category: 'UPPER', name: 'Подъём гантелей на задние дельты', sortOrder: 5 },
  { id: 'pushUpsClassic', format: 'REPS', withWeight: false, category: 'UPPER', name: 'Отжимания', sortOrder: 6 },
  { id: 'pushUpsNarrow', format: 'REPS', withWeight: false, category: 'UPPER', name: 'Отжимания узкие', sortOrder: 7 },
  { id: 'pushUpsWide', format: 'REPS', withWeight: false, category: 'UPPER', name: 'Отжимания широкие', sortOrder: 8 },
  { id: 'scapularPushUps', format: 'REPS', withWeight: false, category: 'UPPER', name: 'Лопаточные отжимания', sortOrder: 9 },
  // BACK
  { id: 'bandPullUps', format: 'REPS', withWeight: false, category: 'BACK', name: 'Подтягивания с резинкой', sortOrder: 1 },
  { id: 'pullUpsWideNarrow', format: 'REPS', withWeight: false, category: 'BACK', name: 'Подтягивания: широкий + узкий хват', sortOrder: 2 },
  { id: 'pullUpsClassicReverse', format: 'REPS', withWeight: false, category: 'BACK', name: 'Подтягивания: классический + обратный хват', sortOrder: 3 },
  { id: 'scapularPullUps', format: 'REPS', withWeight: false, category: 'BACK', name: 'Лопаточные подтягивания', sortOrder: 4 },
  { id: 'facePull', format: 'REPS', withWeight: true, category: 'BACK', name: 'Тяга к лицу', sortOrder: 5 },
  { id: 'latPullTwoHands', format: 'REPS', withWeight: true, category: 'BACK', name: 'Тяга на широчайшую двумя руками', sortOrder: 6 },
  // CORE
  { id: 'hangingLegRaise', format: 'REPS', withWeight: false, category: 'CORE', name: 'Подъём прямых ног в висе', description: 'Облегчённый вариант — лёжа.', sortOrder: 1 },
  { id: 'lyingLegRaiseBent', format: 'REPS', withWeight: false, category: 'CORE', name: 'Подъём ног лёжа, вторая нога согнута в 90°', sortOrder: 2 },
  { id: 'hangingSideTouches', format: 'REPS', withWeight: false, category: 'CORE', name: 'Боковые касания ногами в висе', sortOrder: 3 },
  { id: 'supportedCrunches', format: 'REPS', withWeight: false, category: 'CORE', name: 'Скручивания корпуса с ногами на опоре', sortOrder: 4 },
  { id: 'obliqueCrunches', format: 'REPS', withWeight: false, category: 'CORE', name: 'Косые скручивания', sortOrder: 5 },
  { id: 'situps', format: 'REPS', withWeight: true, category: 'CORE', name: 'Подъём корпуса лёжа', sortOrder: 6 },
  { id: 'diagonalFold', format: 'REPS', withWeight: false, category: 'CORE', name: 'Диагональная складка', sortOrder: 7 },
  { id: 'boatTwist', format: 'REPS', withWeight: true, category: 'CORE', name: 'Скрутка из лодки', description: 'Можно выполнять с мячом.', sortOrder: 8 },
  { id: 'boatBall', format: 'TIMER', withWeight: true, category: 'CORE', name: 'Лодка с мячом', sortOrder: 9 },
  { id: 'sideBoatBall', format: 'TIMER', withWeight: true, category: 'CORE', name: 'Боковая лодка с мячом', sortOrder: 10 },
  { id: 'plankClimberSteps', format: 'TIMER', withWeight: false, category: 'CORE', name: 'Планка: скалолаз + шаги', sortOrder: 11 },
  { id: 'plankShoulderTapSide', format: 'TIMER', withWeight: false, category: 'CORE', name: 'Планка: касания плеча + боковая', sortOrder: 12 },
  { id: 'bodyHold', format: 'TIMER', withWeight: false, category: 'CORE', name: 'Body hold', description: 'Удержание лодочки на спине.', sortOrder: 13 },
  { id: 'sideBends', format: 'REPS', withWeight: true, category: 'CORE', name: 'Боковые наклоны', description: 'С гантелью.', sortOrder: 14 },
  // LOWER
  { id: 'bulgarianSplitSquat', format: 'REPS', withWeight: true, category: 'LOWER', name: 'Болгарские приседания', description: 'Усложнённый вариант — на босу.', sortOrder: 1 },
  { id: 'sideSquatsSupported', format: 'REPS', withWeight: false, category: 'LOWER', name: 'Боковые приседания с опорой', sortOrder: 2 },
  { id: 'wallSitDumbbell', format: 'TIMER', withWeight: true, category: 'LOWER', name: 'Стульчик с гантелей', sortOrder: 3 },
  { id: 'boxJumpTwoLegs', format: 'REPS', withWeight: false, category: 'LOWER', name: 'Запрыгивания на двух ногах', sortOrder: 4 },
  { id: 'boxJumpOneLeg', format: 'REPS', withWeight: false, category: 'LOWER', name: 'Запрыгивания на одной ноге', sortOrder: 5 },
  { id: 'broadJump', format: 'REPS', withWeight: false, category: 'LOWER', name: 'Прыжки в длину', sortOrder: 6 },
  { id: 'stepUpJump', format: 'REPS', withWeight: false, category: 'LOWER', name: 'Зашагивание с выпрыгиванием', sortOrder: 7 },
  { id: 'jumpLunges', format: 'REPS', withWeight: false, category: 'LOWER', name: 'Выпады в прыжке', sortOrder: 8 },
  { id: 'bosuPlyoJumps', format: 'REPS', withWeight: false, category: 'LOWER', name: 'Плиометрические прыжки на босу', sortOrder: 9 },
  { id: 'singleLegZigzag', format: 'REPS', withWeight: false, category: 'LOWER', name: 'Прыжки на одной ноге зигзагом', sortOrder: 10 },
  { id: 'jumpToBar', format: 'REPS', withWeight: false, category: 'LOWER', name: 'Запрыгивание с захватом перекладины', description: 'Двумя руками; усложнённый вариант — одной рукой.', sortOrder: 11 },
  { id: 'weightedJumpSquat', format: 'REPS', withWeight: true, category: 'LOWER', name: 'Выпрыгивания из приседа с весом', sortOrder: 12 },
];

async function main() {
  for (const standard of standards) {
    await prisma.standard.upsert({
      where: { id: standard.id },
      create: standard,
      update: { name: standard.name, unit: standard.unit },
    });
  }

  await prisma.exercise.deleteMany({ where: { id: { in: removedExerciseIds }, userId: null } });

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
