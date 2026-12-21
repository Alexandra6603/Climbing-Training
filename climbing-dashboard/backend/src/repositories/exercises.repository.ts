import { prisma } from '../db/prisma.js';

export type ExerciseInput = {
  name: string;
  category: string;
  description: string | null;
  format: 'REPS' | 'TIMER';
  withWeight: boolean;
  sets: number | null;
  reps: number | null;
  workSeconds: number | null;
  restSeconds: number | null;
  cycles: number | null;
  restBetweenSets: number | null;
};

const visibleTo = (userId: string) => ({ OR: [{ userId: null }, { userId }] });

/** Отметки уровней — только уровни самого пользователя (у тренера), у остальных список пуст. */
const levelsOf = (userId: string) => ({
  levels: { where: { level: { trainerId: userId } }, select: { levelId: true } },
});

type WithLevels<T> = T & { levels: { levelId: string }[] };
const flattenLevels = <T>({ levels, ...exercise }: WithLevels<T>) => ({ ...exercise, levelIds: levels.map(({ levelId }) => levelId) });

export const exercisesRepository = {
  async list(userId: string, category?: string) {
    const exercises = await prisma.exercise.findMany({
      where: { ...visibleTo(userId), ...(category ? { category } : {}) },
      include: levelsOf(userId),
      orderBy: [
        { category: 'asc' },
        { userId: { sort: 'asc', nulls: 'first' } },
        { sortOrder: 'asc' },
        { createdAt: 'asc' },
      ],
    });
    return exercises.map(flattenLevels);
  },

  async findOwn(userId: string, exerciseId: string) {
    const exercise = await prisma.exercise.findFirst({ where: { id: exerciseId, userId }, include: levelsOf(userId) });
    return exercise && flattenLevels(exercise);
  },

  /** Упражнение из общего каталога или личное этого пользователя. */
  findVisible(userId: string, exerciseId: string) {
    return prisma.exercise.findFirst({ where: { id: exerciseId, ...visibleTo(userId) }, select: { id: true } });
  },

  create(userId: string, data: ExerciseInput) {
    return prisma.exercise.create({ data: { ...data, userId } });
  },

  update(userId: string, exerciseId: string, data: ExerciseInput) {
    return prisma.exercise.updateMany({ where: { id: exerciseId, userId }, data });
  },

  countWorkoutUsages(exerciseId: string) {
    return prisma.workoutExercise.count({ where: { exerciseId } });
  },

  delete(userId: string, exerciseId: string) {
    return prisma.exercise.deleteMany({ where: { id: exerciseId, userId } });
  },
};
