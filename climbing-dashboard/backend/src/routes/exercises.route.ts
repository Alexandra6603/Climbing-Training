import { Router } from 'express';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { setExerciseLevels } from '../controllers/levels.controller.js';
import { createExercise, deleteExercise, getExercise, listExercises, updateExercise } from '../controllers/exercises.controller.js';

export const exercisesRouter = Router();

exercisesRouter.use(requireAuth);
exercisesRouter.get('/', listExercises);
exercisesRouter.get('/:exerciseId', getExercise);
exercisesRouter.post('/', createExercise);
exercisesRouter.put('/:exerciseId', updateExercise);
exercisesRouter.delete('/:exerciseId', deleteExercise);
// Отметки «для каких уровней» — у каждого тренера свои, каталог при этом не меняется.
exercisesRouter.put('/:exerciseId/levels', requireRole('TRAINER'), setExerciseLevels);
