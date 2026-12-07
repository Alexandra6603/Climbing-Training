import { exercisesRepository } from '../repositories/exercises.repository.js';

export const exercisesService = {
  list(category: string) {
    return exercisesRepository.list(category);
  },
};
