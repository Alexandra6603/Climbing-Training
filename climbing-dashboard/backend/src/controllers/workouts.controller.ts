import type { Request, Response } from 'express';
import { workoutsService, type TargetInput } from '../services/workouts.service.js';
import type { RepsTarget, TimerParams, WorkoutFields } from '../repositories/workouts.repository.js';
import { badRequest } from '../http/errors.js';

const MAX_EXERCISES = 50;
const isId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 64;

const optionalText = (value: unknown, max: number, field: string) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.trim().length > max) throw badRequest(`${field}: не больше ${max} символов.`);
  return value.trim() || null;
};

const parseDate = (value: unknown) => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw badRequest('Дата в формате ГГГГ-ММ-ДД.');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw badRequest('Некорректная дата.');
  return date;
};

const timerFields: [keyof TimerParams, number, number][] = [
  ['prepSeconds', 0, 600],
  ['workSeconds', 1, 3600],
  ['restSeconds', 0, 3600],
  ['cycles', 1, 100],
  ['sets', 1, 100],
  ['restBetweenSets', 0, 3600],
];

/** Таймер либо целиком (все поля — целые в допустимых пределах), либо null. */
const parseTimer = (value: unknown): TimerParams | null => {
  if (value === undefined || value === null) return null;
  const timer = value as Record<string, unknown>;
  const result = {} as TimerParams;
  for (const [key, min, max] of timerFields) {
    const field = timer[key];
    if (typeof field !== 'number' || !Number.isInteger(field) || field < min || field > max) {
      throw badRequest('Параметры таймера: целые числа — работа от 1 сек, циклов и сетов от 1, отдых и подготовка от 0.');
    }
    result[key] = field;
  }
  return result;
};

const optionalNumber = (value: unknown, min: number, max: number, field: string, integer: boolean) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw badRequest(`${field}: ${integer ? 'целое ' : ''}число от ${min} до ${max}.`);
  }
  return integer ? value : Math.round(value * 100) / 100;
};

/** Задание для упражнения на повторы: подходы, повторения, минимальный вес. */
const parseRepsTarget = (value: unknown): RepsTarget | null => {
  if (value === undefined || value === null) return null;
  const target = value as Record<string, unknown>;
  return {
    sets: optionalNumber(target.sets, 1, 100, 'Подходы', true),
    reps: optionalNumber(target.reps, 1, 1000, 'Повторения', true),
    weightKg: optionalNumber(target.weightKg, 0, 500, 'Вес', false),
  };
};

const parseFields = (value: unknown): WorkoutFields => {
  const body = (value ?? {}) as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 100) throw badRequest('Название тренировки — от 1 до 100 символов.');

  if (!Array.isArray(body.exercises) || body.exercises.length > MAX_EXERCISES) {
    throw badRequest(`Список упражнений обязателен, максимум ${MAX_EXERCISES}.`);
  }
  const exercises = body.exercises.map((item) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    if (!isId(entry.exerciseId)) throw badRequest('У каждого упражнения должен быть exerciseId.');
    if (entry.id !== undefined && !isId(entry.id)) throw badRequest('Некорректный id упражнения тренировки.');
    return {
      ...(entry.id ? { id: entry.id as string } : {}),
      exerciseId: entry.exerciseId,
      note: optionalText(entry.note, 300, 'Комментарий к упражнению'),
      timer: parseTimer(entry.timer),
      target: parseRepsTarget(entry.target),
    };
  });

  return { name, date: parseDate(body.date), note: optionalText(body.note, 2000, 'Заметка'), exercises };
};

const parseTarget = (value: unknown): TargetInput => {
  const target = (value ?? { type: 'SELF' }) as Record<string, unknown>;
  if (target.type === 'SELF') return { type: 'SELF' };
  if (target.type === 'GROUP' && isId(target.groupId)) return { type: 'GROUP', groupId: target.groupId };
  if (target.type === 'USER' && isId(target.userId)) return { type: 'USER', userId: target.userId };
  throw badRequest('Укажите, для кого тренировка: SELF, GROUP с groupId или USER с userId.');
};

const actor = (req: Request) => ({ id: req.authUser!.id, profileType: req.authUser!.profileType });
const workoutId = (req: Request) => String(req.params.workoutId);

export const listWorkouts = async (req: Request, res: Response) => {
  const { groupId, userId } = req.query;
  return res.json(await workoutsService.list(req.authUser!.id, {
    ...(isId(groupId) ? { groupId } : {}),
    ...(isId(userId) ? { userId } : {}),
  }));
};

export const getWorkout = async (req: Request, res: Response) =>
  res.json(await workoutsService.get(req.authUser!.id, workoutId(req)));

export const createWorkout = async (req: Request, res: Response) =>
  res.status(201).json(await workoutsService.create(actor(req), parseTarget(req.body?.target), parseFields(req.body)));

export const updateWorkout = async (req: Request, res: Response) =>
  res.json(await workoutsService.update(actor(req), workoutId(req), parseFields(req.body)));

const MAX_COPIES = 30;

/** copies: [{ date: 'ГГГГ-ММ-ДД' | null, target: { type, groupId | userId } }] */
const parseCopies = (value: unknown) => {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_COPIES) {
    throw badRequest(`Укажите от 1 до ${MAX_COPIES} копий.`);
  }
  return value.map((item) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    return { date: parseDate(entry.date), target: parseTarget(entry.target) };
  });
};

/** Новое название копий — необязательно; пустое — оставить как у исходной тренировки. */
const parseCopyName = (value: unknown) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.trim().length > 100) throw badRequest('Название тренировки — до 100 символов.');
  return value.trim() || null;
};

export const copyWorkout = async (req: Request, res: Response) =>
  res.status(201).json(await workoutsService.copy(actor(req), workoutId(req), parseCopies(req.body?.copies), parseCopyName(req.body?.name)));

export const deleteWorkout = async (req: Request, res: Response) => {
  await workoutsService.delete(req.authUser!.id, workoutId(req));
  return res.status(204).send();
};

export const addNote = async (req: Request, res: Response) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (text.length > 1000) throw badRequest('Текст заметки — до 1000 символов.');
  const weightKg = optionalNumber(req.body?.weightKg, 0, 500, 'Вес', false);
  if (!text && weightKg === null) throw badRequest('Запишите текст заметки или вес.');
  const date = parseDate(req.body?.date) ?? parseDate(new Date().toISOString().slice(0, 10))!;
  const note = await workoutsService.addNote(req.authUser!.id, workoutId(req), String(req.params.itemId), date, { text, weightKg });
  return res.status(201).json(note);
};

export const deleteNote = async (req: Request, res: Response) => {
  await workoutsService.deleteNote(req.authUser!.id, workoutId(req), String(req.params.itemId), String(req.params.noteId));
  return res.status(204).send();
};
