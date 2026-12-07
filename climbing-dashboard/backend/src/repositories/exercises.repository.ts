import { prisma } from '../db/prisma.js';

export const exercisesRepository = {
  list(category: string) {
    return prisma.exercise.findMany({
      where: { category },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  },
};
