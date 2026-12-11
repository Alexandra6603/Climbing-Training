import { exercisesRepository, type ExerciseInput } from '../repositories/exercises.repository.js';

export const exercisesService = {
  list(userId: string, category?: string) {
    return exercisesRepository.list(userId, category);
  },

  findOwn(userId: string, exerciseId: string) {
    return exercisesRepository.findOwn(userId, exerciseId);
  },

  create(userId: string, data: ExerciseInput) {
    return exercisesRepository.create(userId, data);
  },

  async update(userId: string, exerciseId: string, data: ExerciseInput) {
    const result = await exercisesRepository.update(userId, exerciseId, data);
    if (result.count === 0) return null;
    return exercisesRepository.findOwn(userId, exerciseId);
  },

  async isUsedInWorkouts(exerciseId: string) {
    return (await exercisesRepository.countWorkoutUsages(exerciseId)) > 0;
  },

  async delete(userId: string, exerciseId: string) {
    const result = await exercisesRepository.delete(userId, exerciseId);
    return result.count > 0;
  },
};
