import { prisma } from '../db/prisma.js';

const levelSelect = { id: true, name: true } as const;

export const levelsRepository = {
  list(trainerId: string) {
    return prisma.level.findMany({ where: { trainerId }, select: levelSelect, orderBy: { createdAt: 'asc' } });
  },

  find(levelId: string) {
    return prisma.level.findUnique({ where: { id: levelId }, select: { id: true, trainerId: true } });
  },

  /** Сколько уровней из списка принадлежат тренеру. */
  countOwned(trainerId: string, levelIds: string[]) {
    return prisma.level.count({ where: { trainerId, id: { in: levelIds } } });
  },

  create(trainerId: string, name: string) {
    return prisma.level.create({ data: { trainerId, name }, select: levelSelect });
  },

  rename(levelId: string, name: string) {
    return prisma.level.update({ where: { id: levelId }, data: { name }, select: levelSelect });
  },

  delete(levelId: string) {
    return prisma.level.delete({ where: { id: levelId } });
  },

  /** Заменяет отметки тренера у упражнения; отметки других тренеров не трогает. */
  setExerciseLevels(trainerId: string, exerciseId: string, levelIds: string[]) {
    return prisma.$transaction([
      prisma.exerciseLevel.deleteMany({ where: { exerciseId, level: { trainerId } } }),
      prisma.exerciseLevel.createMany({ data: levelIds.map((levelId) => ({ exerciseId, levelId })) }),
    ]);
  },
};
