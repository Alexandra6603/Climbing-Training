import type { Request, Response } from 'express';
import { exercisesService } from '../services/exercises.service.js';

const categories = new Set(['FINGERS_CAMPUS']);

export const listExercises = async (req: Request, res: Response) => {
  const category = typeof req.query.category === 'string' ? req.query.category : 'FINGERS_CAMPUS';
  if (!categories.has(category)) {
    return res.status(400).json({ message: 'Неизвестный блок упражнений.' });
  }

  return res.json(await exercisesService.list(category));
};
