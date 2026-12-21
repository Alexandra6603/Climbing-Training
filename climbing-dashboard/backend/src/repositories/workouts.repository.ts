import { prisma } from '../db/prisma.js';
import { personSelect } from './groups.repository.js';

export type TimerParams = {
  prepSeconds: number;
  workSeconds: number;
  restSeconds: number;
  cycles: number;
  sets: number;
  restBetweenSets: number;
};

/** Задание для упражнения на повторы; любое поле может быть пустым. */
export type RepsTarget = {
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
};

export type WorkoutItemInput = {
  /** id уже существующего упражнения тренировки — чтобы при редактировании сохранить его заметки. */
  id?: string;
  exerciseId: string;
  note: string | null;
  timer: TimerParams | null;
  target?: RepsTarget | null;
};

export type WorkoutFields = {
  name: string;
  date: Date | null;
  note: string | null;
  exercises: WorkoutItemInput[];
};

/** Запись к упражнению: текст (может быть пустым, если указан вес) и вес в кг. */
export type NoteEntry = { text: string; weightKg: number | null };

export type WorkoutTarget = { userId: string; groupId?: never } | { groupId: string; userId?: never };

/**
 * Кто видит тренировку: адресат, автор, участники группы и её тренер.
 * Это единственное место, где задаются права на чтение.
 */
export const visibleTo = (userId: string) => ({
  OR: [
    { userId },
    { createdById: userId },
    { group: { members: { some: { userId } } } },
    { group: { trainerId: userId } },
  ],
});

const summaryInclude = {
  group: { select: { id: true, name: true } },
  user: { select: personSelect },
  createdBy: { select: personSelect },
  _count: { select: { exercises: true } },
} as const;

const noTimer = { prepSeconds: null, workSeconds: null, restSeconds: null, cycles: null, sets: null, restBetweenSets: null };

const itemData = ({ note, timer, target }: WorkoutItemInput, position: number) => ({
  note,
  position,
  ...(timer ?? noTimer),
  targetSets: target?.sets ?? null,
  targetReps: target?.reps ?? null,
  targetWeightKg: target?.weightKg ?? null,
});

export const workoutsRepository = {
  list(userId: string, filter: { groupId?: string; userId?: string }) {
    return prisma.workout.findMany({
      where: { AND: [visibleTo(userId), filter] },
      include: summaryInclude,
      orderBy: [{ date: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }],
    });
  },

  /** Заметки личные: к каждому упражнению отдаём только заметки самого пользователя. */
  findVisible(userId: string, workoutId: string) {
    return prisma.workout.findFirst({
      where: { id: workoutId, ...visibleTo(userId) },
      include: {
        ...summaryInclude,
        exercises: {
          orderBy: { position: 'asc' },
          include: {
            exercise: true,
            notes: {
              where: { userId },
              include: { user: { select: personSelect } },
              orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            },
          },
        },
      },
    });
  },

  findMeta(workoutId: string) {
    return prisma.workout.findUnique({
      where: { id: workoutId },
      select: { id: true, createdById: true, exercises: { select: { id: true, exerciseId: true } } },
    });
  },

  /** Упражнения из списка, доступные пользователю: общий каталог или его личные. */
  findUsableExercises(userId: string, exerciseIds: string[]) {
    return prisma.exercise.findMany({
      where: { id: { in: exerciseIds }, OR: [{ userId: null }, { userId }] },
      select: { id: true, name: true, format: true, withWeight: true },
    });
  },

  create(createdById: string, target: WorkoutTarget, { exercises, ...fields }: WorkoutFields) {
    return prisma.workout.create({
      data: {
        ...fields,
        ...target,
        createdById,
        exercises: { create: exercises.map((item, position) => ({ exerciseId: item.exerciseId, ...itemData(item, position) })) },
      },
    });
  },

  /** Несколько тренировок с одинаковым содержимым одной транзакцией: либо все копии, либо ни одной. */
  createCopies(createdById: string, copies: { target: WorkoutTarget; date: Date | null }[], fields: WorkoutFields) {
    return prisma.$transaction(copies.map(({ target, date }) => this.create(createdById, target, { ...fields, date })));
  },

  /** Обновляет упражнения на месте: оставшиеся сохраняют id и заметки, убранные удаляются вместе с заметками. */
  update(workoutId: string, { exercises, ...fields }: WorkoutFields) {
    const keptIds = exercises.flatMap(({ id }) => (id ? [id] : []));
    return prisma.$transaction([
      prisma.workoutExercise.deleteMany({ where: { workoutId, id: { notIn: keptIds } } }),
      ...exercises.map((item, position) => (item.id
        ? prisma.workoutExercise.update({ where: { id: item.id, workoutId }, data: itemData(item, position) })
        : prisma.workoutExercise.create({ data: { workoutId, exerciseId: item.exerciseId, ...itemData(item, position) } }))),
      prisma.workout.update({ where: { id: workoutId }, data: fields }),
    ]);
  },

  delete(workoutId: string) {
    return prisma.workout.delete({ where: { id: workoutId } });
  },

  addNote(workoutExerciseId: string, userId: string, date: Date, { text, weightKg }: NoteEntry) {
    return prisma.workoutExerciseNote.create({
      data: { workoutExerciseId, userId, date, text, weightKg },
      include: { user: { select: personSelect } },
    });
  },

  findNote(noteId: string) {
    return prisma.workoutExerciseNote.findUnique({
      where: { id: noteId },
      select: { id: true, userId: true, workoutExerciseId: true, workoutExercise: { select: { workoutId: true } } },
    });
  },

  deleteNote(noteId: string) {
    return prisma.workoutExerciseNote.delete({ where: { id: noteId } });
  },
};
