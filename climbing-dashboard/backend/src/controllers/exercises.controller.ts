import type { Request, Response } from 'express';
import { exercisesService } from '../services/exercises.service.js';
import type { ExerciseInput } from '../repositories/exercises.repository.js';

const categories = new Set(['FINGERS_CAMPUS', 'UPPER', 'BACK', 'CORE', 'LOWER', 'SFP']);
const formats = new Set(['REPS', 'TIMER']);
const notFound = { message: 'Упражнение не найдено или его нельзя изменить.' };
const invalidInput = { message: 'Укажите название, группу и формат; числовые параметры должны быть целыми неотрицательными числами.' };

const optionalInteger = (value: unknown, minimum: number): number | null | undefined => {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minimum || value > 100000) return undefined;
  return value;
};

const parseExerciseInput = (value: unknown): ExerciseInput | null => {
  if (!value || typeof value !== 'object') return null;
  const body = value as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 100) return null;
  if (typeof body.category !== 'string' || !categories.has(body.category)) return null;
  if (typeof body.format !== 'string' || !formats.has(body.format)) return null;
  if (body.withWeight !== undefined && typeof body.withWeight !== 'boolean') return null;
  if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') return null;
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length > 1000) return null;

  const numbers = {
    sets: optionalInteger(body.sets, 1),
    reps: optionalInteger(body.reps, 1),
    workSeconds: optionalInteger(body.workSeconds, 1),
    restSeconds: optionalInteger(body.restSeconds, 0),
    cycles: optionalInteger(body.cycles, 1),
    restBetweenSets: optionalInteger(body.restBetweenSets, 0),
  };
  if (Object.values(numbers).some((number) => number === undefined)) return null;
  const format = body.format as ExerciseInput['format'];
  const isTimer = format === 'TIMER';

  return {
    name,
    category: body.category,
    description: description || null,
    format,
    withWeight: body.withWeight === true,
    sets: numbers.sets!,
    reps: isTimer ? null : numbers.reps!,
    workSeconds: isTimer ? numbers.workSeconds! : null,
    restSeconds: isTimer ? numbers.restSeconds! : null,
    cycles: isTimer ? numbers.cycles! : null,
    restBetweenSets: isTimer ? numbers.restBetweenSets! : null,
  };
};

export const listExercises = async (req: Request, res: Response) => {
  const category = typeof req.query.category === 'string' ? req.query.category : 'FINGERS_CAMPUS';
  if (category !== 'ALL' && !categories.has(category)) {
    return res.status(400).json({ message: 'Неизвестный блок упражнений.' });
  }

  return res.json(await exercisesService.list(req.authUser!.id, category === 'ALL' ? undefined : category));
};

export const getExercise = async (req: Request, res: Response) => {
  const exercise = await exercisesService.findOwn(req.authUser!.id, String(req.params.exerciseId));
  if (!exercise) return res.status(404).json(notFound);
  return res.json(exercise);
};

export const createExercise = async (req: Request, res: Response) => {
  const input = parseExerciseInput(req.body);
  if (!input) return res.status(400).json(invalidInput);
  return res.status(201).json(await exercisesService.create(req.authUser!.id, input));
};

export const updateExercise = async (req: Request, res: Response) => {
  const input = parseExerciseInput(req.body);
  if (!input) return res.status(400).json(invalidInput);
  const exercise = await exercisesService.update(req.authUser!.id, String(req.params.exerciseId), input);
  if (!exercise) return res.status(404).json(notFound);
  return res.json(exercise);
};

export const deleteExercise = async (req: Request, res: Response) => {
  const exerciseId = String(req.params.exerciseId);
  if (!(await exercisesService.findOwn(req.authUser!.id, exerciseId))) return res.status(404).json(notFound);
  if (await exercisesService.isUsedInWorkouts(exerciseId)) {
    return res.status(409).json({ message: 'Упражнение используется в тренировках. Сначала уберите его оттуда.' });
  }
  const deleted = await exercisesService.delete(req.authUser!.id, exerciseId);
  if (!deleted) return res.status(404).json(notFound);
  return res.status(204).send();
};
