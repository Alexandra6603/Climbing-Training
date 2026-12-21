import type { Request, Response } from 'express';
import { levelsService } from '../services/levels.service.js';
import { badRequest } from '../http/errors.js';

const isId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 64;

const parseName = (body: unknown) => {
  const raw = (body as { name?: unknown })?.name;
  const name = typeof raw === 'string' ? raw.trim() : '';
  if (!name || name.length > 40) throw badRequest('Название уровня — от 1 до 40 символов.');
  return name;
};

export const parseLevelIds = (value: unknown) => {
  if (!Array.isArray(value) || value.length > 30 || !value.every(isId)) throw badRequest('levelIds — список id уровней.');
  return value as string[];
};

const trainerId = (req: Request) => req.authUser!.id;
const levelId = (req: Request) => String(req.params.levelId);

export const listLevels = async (req: Request, res: Response) =>
  res.json(await levelsService.list(trainerId(req)));

export const createLevel = async (req: Request, res: Response) =>
  res.status(201).json(await levelsService.create(trainerId(req), parseName(req.body)));

export const renameLevel = async (req: Request, res: Response) =>
  res.json(await levelsService.rename(trainerId(req), levelId(req), parseName(req.body)));

export const deleteLevel = async (req: Request, res: Response) => {
  await levelsService.delete(trainerId(req), levelId(req));
  return res.status(204).send();
};

export const setExerciseLevels = async (req: Request, res: Response) =>
  res.json(await levelsService.setExerciseLevels(trainerId(req), String(req.params.exerciseId), parseLevelIds(req.body?.levelIds)));
