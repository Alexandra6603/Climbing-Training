import { Prisma } from '../generated/prisma/client.js';
import { levelsRepository } from '../repositories/levels.repository.js';
import { exercisesRepository } from '../repositories/exercises.repository.js';
import { badRequest, conflict, notFound } from '../http/errors.js';

export const MAX_LEVELS = 30;

const levelNotFound = () => notFound('Уровень не найден.');
const duplicate = () => conflict('Уровень с таким названием уже есть.');

const isDuplicate = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

async function requireOwnLevel(trainerId: string, levelId: string) {
  const level = await levelsRepository.find(levelId);
  if (!level || level.trainerId !== trainerId) throw levelNotFound();
  return level;
}

/** Все ли уровни из списка — уровни этого тренера. */
export async function requireOwnLevels(trainerId: string, levelIds: string[]) {
  const unique = [...new Set(levelIds)];
  if (unique.length && (await levelsRepository.countOwned(trainerId, unique)) !== unique.length) {
    throw badRequest('Некоторые уровни не найдены.');
  }
  return unique;
}

/** Справочник уровней у каждого тренера свой: «6а–6б», «новички» и т. п. */
export const levelsService = {
  list(trainerId: string) {
    return levelsRepository.list(trainerId);
  },

  async create(trainerId: string, name: string) {
    if ((await levelsRepository.list(trainerId)).length >= MAX_LEVELS) {
      throw badRequest(`Можно завести не больше ${MAX_LEVELS} уровней.`);
    }
    try {
      return await levelsRepository.create(trainerId, name);
    } catch (error) {
      if (isDuplicate(error)) throw duplicate();
      throw error;
    }
  },

  async rename(trainerId: string, levelId: string, name: string) {
    await requireOwnLevel(trainerId, levelId);
    try {
      return await levelsRepository.rename(levelId, name);
    } catch (error) {
      if (isDuplicate(error)) throw duplicate();
      throw error;
    }
  },

  /** Отметки упражнений удаляются вместе с уровнем, у групп уровень сбрасывается. */
  async delete(trainerId: string, levelId: string) {
    await requireOwnLevel(trainerId, levelId);
    await levelsRepository.delete(levelId);
  },

  /** Отметить можно упражнение из общего каталога или своё; отметки видны только этому тренеру. */
  async setExerciseLevels(trainerId: string, exerciseId: string, levelIds: string[]) {
    if (!(await exercisesRepository.findVisible(trainerId, exerciseId))) throw notFound('Упражнение не найдено.');
    const unique = await requireOwnLevels(trainerId, levelIds);
    await levelsRepository.setExerciseLevels(trainerId, exerciseId, unique);
    return { levelIds: unique };
  },
};

