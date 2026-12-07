import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware.js';
import { listExercises } from '../controllers/exercises.controller.js';

export const exercisesRouter = Router();

exercisesRouter.use(requireAuth);
exercisesRouter.get('/', listExercises);
