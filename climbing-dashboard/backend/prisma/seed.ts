import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const standards = [
  { id: 'deadHangLeft', name: 'Вис на пальцах, левая', nameEn: 'Dead hang, left', unit: 'kg' },
  { id: 'deadHangRight', name: 'Вис на пальцах, правая', nameEn: 'Dead hang, right', unit: 'kg' },
  { id: 'pinchLeft', name: 'Щипок, левая', nameEn: 'Pinch, left', unit: 'kg' },
  { id: 'pinchRight', name: 'Щипок, правая', nameEn: 'Pinch, right', unit: 'kg' },
  { id: 'hang7sec', name: 'Вис 7 сек с весом', nameEn: '7-second weighted hang', unit: 'kg' },
  { id: 'hang7to3', name: 'Вис 7/3', nameEn: 'Hang 7/3', unit: 'rep' },
  { id: 'weightedPullUps', name: 'Подтягивания с весом', nameEn: 'Weighted pull-ups', unit: 'kg' },
  { id: 'pushUps', name: 'Отжимания', nameEn: 'Push-ups', unit: 'rep' },
  { id: 'plank', name: 'Планка', nameEn: 'Plank', unit: 'sec' },
  { id: 'jump', name: 'Прыжок', nameEn: 'Jump', unit: 'cm' },
  { id: 'hang', name: 'Вис на время', nameEn: 'Timed hang', unit: 'sec' },
  { id: 'pullUps', name: 'Подтягивания', nameEn: 'Pull-ups', unit: 'rep' },
  { id: 'boxSplit', name: 'Поперечный шпагат', nameEn: 'Box split', unit: 'cm' },
  { id: 'KneeToWall', name: 'Колено к стене', nameEn: 'Knee to wall', unit: 'cm' },
  { id: 'shoulderMob', name: 'Подвижность плеч', nameEn: 'Shoulder mobility', unit: 'cm' },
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
    description: 'Жим кистью из открытого в закрытый хват. Нагрузка рассчитывается от норматива «Вис на пальцах».',
    workSeconds: 30, restSeconds: 10, cycles: 6, sets: 2, restBetweenSets: 120,
    loadPercent: 20, loadStandardLeft: 'deadHangLeft', loadStandardRight: 'deadHangRight',
    edgeSizeMm: '20–25', sortOrder: 1,
  },
  {
    id: 'halfCrimp50', format: 'TIMER', withWeight: true, category: 'FINGERS_CAMPUS', name: '50% Халф кримп',
    description: 'Нагрузка рассчитывается от норматива «Вис на пальцах».',
    workSeconds: 7, restSeconds: 5, cycles: 16, sets: 3, restBetweenSets: 120,
    loadPercent: 50, loadStandardLeft: 'deadHangLeft', loadStandardRight: 'deadHangRight',
    edgeSizeMm: '20', sortOrder: 2,
  },
  {
    id: 'halfCrimp70', format: 'TIMER', withWeight: true, category: 'FINGERS_CAMPUS', name: '70% Халф кримп',
    description: 'Нагрузка рассчитывается от норматива «Вис на пальцах».',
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
    description: 'Щипок 5 см. Нагрузка рассчитывается от норматива «Щипок».',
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
  { id: 'bodyHold', format: 'TIMER', withWeight: false, category: 'CORE', name: 'Лодочка на спине', description: 'Статичное удержание лодочки (body hold).', sortOrder: 13 },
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
  // SFP
  {
    id: 'sfpShouldersDumbbells', format: 'REPS', withWeight: true, category: 'SFP', name: 'СФП: плечи с гантелями',
    description: '1. Экстензия (подъём рук перед собой) 2×15\n2. Флексия (подъём рук за спиной) 2×15\n3. Внутреннее вращение 2×15\n4. Внешнее вращение 2×15',
    sets: 2, reps: 15, sortOrder: 1,
  },
  {
    id: 'sfpBosuStability', format: 'TIMER', withWeight: false, category: 'SFP', name: 'БОСУ: сет на стабилизацию',
    description: '1. Перекат с носка на пятку\n2. Касания носком по кресту\n3. Касание рукой пола',
    workSeconds: 40, restSeconds: 10, cycles: 4, sets: 3, restBetweenSets: 120, sortOrder: 2,
  },
  {
    id: 'sfpWristElbow', format: 'REPS', withWeight: true, category: 'SFP', name: 'СФП: запястья и локти',
    description: '1. Сгибание кисти 2×15\n2. Разгибание кисти 2×15\n3. Пронация + супинация 1×15–20',
    sortOrder: 3,
  },
  {
    id: 'sfpKneeAbduction', format: 'TIMER', withWeight: false, category: 'SFP', name: 'СФП колени: приведение и отведение ноги',
    description: 'Удержание в статике.',
    workSeconds: 15, restSeconds: 10, cycles: 8, sets: 4, restBetweenSets: 30, sortOrder: 4,
  },
  {
    id: 'sfpKneeFlexion', format: 'TIMER', withWeight: false, category: 'SFP', name: 'СФП колени: сгибание и разгибание',
    description: 'Удержание в статике.',
    workSeconds: 10, restSeconds: 10, cycles: 8, sets: 4, restBetweenSets: 30, sortOrder: 5,
  },
  {
    id: 'sfpShouldersBands', format: 'TIMER', withWeight: false, category: 'SFP', name: 'СФП: плечи с резинками',
    description: 'Тайминги одни на все 4 упражнения.\n1. Круговые вращения руками с резинкой\n2. Разведение рук в стороны (разрывание)\n3. Флексия + экстензия с 90° в локтях\n4. Диагональное разведение за спиной (разрывание)',
    workSeconds: 10, restSeconds: 10, cycles: 6, sets: 5, restBetweenSets: 90, sortOrder: 6,
  },
  {
    id: 'sfpAnkleHips', format: 'REPS', withWeight: true, category: 'SFP', name: 'СФП: голеностоп и бёдра',
    description: '1. Подъём гири/гантели на носке 2×10\n2. Подъёмы на носках с весом 2×15\n3. Сидение на носке 20×10×6×2×20\n4. Подъём ноги над предметом 2×10 (в обе стороны)',
    sortOrder: 7,
  },
];

/** Английские тексты каталога. Ключ — id упражнения; русские тексты лежат в самом упражнении. */
const exerciseEn: Record<string, { nameEn: string; descriptionEn?: string; repetitionsEn?: string; footSupportEn?: string }> = {
  halfCrimp20: { nameEn: '20% half crimp', descriptionEn: 'Finger curls from an open to a closed grip. Load is based on your dead hang standard.' },
  halfCrimp50: { nameEn: '50% half crimp', descriptionEn: 'Load is based on your dead hang standard.' },
  halfCrimp70: { nameEn: '70% half crimp', descriptionEn: 'Load is based on your dead hang standard.' },
  passivesPinchCampus: { nameEn: 'Slopers + 50% pinches', descriptionEn: 'Campus slopers: move from 80 mm to 110 mm with a foot on the rung.', footSupportEn: 'Foot on the rung' },
  pinch50: { nameEn: '50% pinches', descriptionEn: '5 cm pinch. Load is based on your pinch standard.' },
  campusSequential: { nameEn: 'Campus: alternating moves', descriptionEn: '1–4(5) from a flag or by matching. One move at a time, 5 times per hand.', repetitionsEn: '5 times per hand', footSupportEn: 'Feet on the rung' },
  campusBothHands: { nameEn: 'Campus: 1–3–4(5) with both hands', descriptionEn: 'Both hands at once, starting from both feet.', footSupportEn: 'From both feet' },
  campusMatch: { nameEn: 'Campus: matching 1–4(5)', descriptionEn: 'Matching hands, starting from both feet.', footSupportEn: 'From both feet' },
  bicepsCurlReverse: { nameEn: 'Reverse-grip barbell curl' },
  bicepsCurl: { nameEn: 'Barbell biceps curl' },
  dumbbellShoulderPress: { nameEn: 'Dumbbell shoulder press' },
  frontLateralDeltRaise: { nameEn: 'Dumbbell front and lateral raise' },
  rearDeltRaise: { nameEn: 'Dumbbell rear delt raise' },
  pushUpsClassic: { nameEn: 'Push-ups' },
  pushUpsNarrow: { nameEn: 'Close-grip push-ups' },
  pushUpsWide: { nameEn: 'Wide push-ups' },
  scapularPushUps: { nameEn: 'Scapular push-ups' },
  bandPullUps: { nameEn: 'Band-assisted pull-ups' },
  pullUpsWideNarrow: { nameEn: 'Pull-ups: wide + close grip' },
  pullUpsClassicReverse: { nameEn: 'Pull-ups: overhand + underhand grip' },
  scapularPullUps: { nameEn: 'Scapular pull-ups' },
  facePull: { nameEn: 'Face pull' },
  latPullTwoHands: { nameEn: 'Two-arm lat pulldown' },
  hangingLegRaise: { nameEn: 'Hanging straight-leg raise', descriptionEn: 'Easier option: lying down.' },
  lyingLegRaiseBent: { nameEn: 'Lying leg raise, other leg bent at 90°' },
  hangingSideTouches: { nameEn: 'Hanging side toe touches' },
  supportedCrunches: { nameEn: 'Crunches with feet supported' },
  obliqueCrunches: { nameEn: 'Oblique crunches' },
  situps: { nameEn: 'Sit-ups' },
  diagonalFold: { nameEn: 'Diagonal V-up' },
  boatTwist: { nameEn: 'Russian twist', descriptionEn: 'Can be done with a ball.' },
  boatBall: { nameEn: 'Boat hold with a ball' },
  sideBoatBall: { nameEn: 'Side boat hold with a ball' },
  plankClimberSteps: { nameEn: 'Plank: mountain climbers + steps' },
  plankShoulderTapSide: { nameEn: 'Plank: shoulder taps + side plank' },
  bodyHold: { nameEn: 'Body hold', descriptionEn: 'Static hollow body hold on your back.' },
  sideBends: { nameEn: 'Side bends', descriptionEn: 'With a dumbbell.' },
  bulgarianSplitSquat: { nameEn: 'Bulgarian split squat', descriptionEn: 'Harder option: on a BOSU.' },
  sideSquatsSupported: { nameEn: 'Supported side squats' },
  wallSitDumbbell: { nameEn: 'Wall sit with a dumbbell' },
  boxJumpTwoLegs: { nameEn: 'Two-leg box jumps' },
  boxJumpOneLeg: { nameEn: 'Single-leg box jumps' },
  broadJump: { nameEn: 'Broad jumps' },
  stepUpJump: { nameEn: 'Step-up jumps' },
  jumpLunges: { nameEn: 'Jump lunges' },
  bosuPlyoJumps: { nameEn: 'Plyometric BOSU jumps' },
  singleLegZigzag: { nameEn: 'Single-leg zigzag hops' },
  jumpToBar: { nameEn: 'Jump to bar', descriptionEn: 'With both hands; harder option: one hand.' },
  weightedJumpSquat: { nameEn: 'Weighted jump squats' },
  sfpShouldersDumbbells: { nameEn: 'Shoulder prep with dumbbells', descriptionEn: '1. Extension (arm raise in front) 2×15\n2. Flexion (arm raise behind the back) 2×15\n3. Internal rotation 2×15\n4. External rotation 2×15' },
  sfpBosuStability: { nameEn: 'BOSU stability set', descriptionEn: '1. Toe-to-heel roll\n2. Toe taps in a cross pattern\n3. Hand touch to the floor' },
  sfpWristElbow: { nameEn: 'Wrist and elbow prep', descriptionEn: '1. Wrist curl 2×15\n2. Reverse wrist curl 2×15\n3. Pronation + supination 1×15–20' },
  sfpKneeAbduction: { nameEn: 'Knee prep: leg adduction and abduction', descriptionEn: 'Static hold.' },
  sfpKneeFlexion: { nameEn: 'Knee prep: flexion and extension', descriptionEn: 'Static hold.' },
  sfpShouldersBands: { nameEn: 'Shoulder prep with bands', descriptionEn: 'Same timing for all 4 exercises.\n1. Arm circles with a band\n2. Band pull-apart\n3. Flexion + extension with elbows at 90°\n4. Diagonal pull-apart behind the back' },
  sfpAnkleHips: { nameEn: 'Ankle and hip prep', descriptionEn: '1. Kettlebell/dumbbell lift on the toe 2×10\n2. Weighted calf raises 2×15\n3. Sitting on the toe 20×10×6×2×20\n4. Leg lift over an object 2×10 (both directions)' },
};

async function main() {
  for (const standard of standards) {
    await prisma.standard.upsert({
      where: { id: standard.id },
      create: standard,
      update: { name: standard.name, nameEn: standard.nameEn, unit: standard.unit },
    });
  }

  await prisma.exercise.deleteMany({ where: { id: { in: removedExerciseIds }, userId: null } });

  for (const base of exercises) {
    const translation = exerciseEn[base.id];
    if (!translation) throw new Error(`Нет английского перевода для упражнения ${base.id}`);
    const exercise = { ...base, ...translation };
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
