import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware.js';
import { createExercise, deleteExercise, getExercise, listExercises, updateExercise } from '../controllers/exercises.controller.js';

export const exercisesRouter = Router();

exercisesRouter.use(requireAuth);
exercisesRouter.get('/', listExercises);
exercisesRouter.get('/:exerciseId', getExercise);
exercisesRouter.post('/', createExercise);
exercisesRouter.put('/:exerciseId', updateExercise);
exercisesRouter.delete('/:exerciseId', deleteExercise);
