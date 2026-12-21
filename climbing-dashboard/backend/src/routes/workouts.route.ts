import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware.js';
import { addNote, copyWorkout, createWorkout, deleteNote, deleteWorkout, getWorkout, listWorkouts, updateWorkout } from '../controllers/workouts.controller.js';

// Права зависят от адресата тренировки (себе / группе / ученику), поэтому их проверяет workoutsService.
export const workoutsRouter = Router();
workoutsRouter.use(requireAuth);

workoutsRouter.get('/', listWorkouts);
workoutsRouter.get('/:workoutId', getWorkout);
workoutsRouter.post('/', createWorkout);
workoutsRouter.put('/:workoutId', updateWorkout);
workoutsRouter.post('/:workoutId/copy', copyWorkout);
workoutsRouter.delete('/:workoutId', deleteWorkout);
workoutsRouter.post('/:workoutId/exercises/:itemId/notes', addNote);
workoutsRouter.delete('/:workoutId/exercises/:itemId/notes/:noteId', deleteNote);
