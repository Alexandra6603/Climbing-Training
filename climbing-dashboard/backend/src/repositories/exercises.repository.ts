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

export const exercisesRepository = {
  list(userId: string, category?: string) {
    return prisma.exercise.findMany({
      where: { ...visibleTo(userId), ...(category ? { category } : {}) },
      orderBy: [
        { category: 'asc' },
        { userId: { sort: 'asc', nulls: 'first' } },
        { sortOrder: 'asc' },
        { createdAt: 'asc' },
      ],
    });
  },

  findOwn(userId: string, exerciseId: string) {
    return prisma.exercise.findFirst({ where: { id: exerciseId, userId } });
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
