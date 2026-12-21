import type { Request, Response } from 'express';
import { groupsService } from '../services/groups.service.js';
import { badRequest } from '../http/errors.js';

const parseName = (body: unknown) => {
  const name = typeof (body as { name?: unknown })?.name === 'string' ? (body as { name: string }).name.trim() : '';
  if (!name || name.length > 80) throw badRequest('Название группы — от 1 до 80 символов.');
  return name;
};

const param = (req: Request, name: string) => String(req.params[name]);

export const listGroups = async (req: Request, res: Response) =>
  res.json(await groupsService.list(req.authUser!.id));

export const getGroup = async (req: Request, res: Response) =>
  res.json(await groupsService.get(req.authUser!.id, param(req, 'groupId')));

export const createGroup = async (req: Request, res: Response) =>
  res.status(201).json(await groupsService.create(req.authUser!.id, parseName(req.body)));

export const renameGroup = async (req: Request, res: Response) =>
  res.json(await groupsService.rename(req.authUser!.id, param(req, 'groupId'), parseName(req.body)));

export const regenerateInvite = async (req: Request, res: Response) =>
  res.json(await groupsService.regenerateInvite(req.authUser!.id, param(req, 'groupId')));

export const deleteGroup = async (req: Request, res: Response) => {
  await groupsService.delete(req.authUser!.id, param(req, 'groupId'));
  return res.status(204).send();
};

export const removeMember = async (req: Request, res: Response) => {
  await groupsService.removeMember(req.authUser!.id, param(req, 'groupId'), param(req, 'userId'));
  return res.status(204).send();
};

export const previewInvite = async (req: Request, res: Response) =>
  res.json(await groupsService.previewInvite(req.authUser!.id, param(req, 'code')));

export const joinByInvite = async (req: Request, res: Response) =>
  res.json(await groupsService.join(req.authUser!.id, param(req, 'code')));

export const setGroupLevel = async (req: Request, res: Response) => {
  const levelId = req.body?.levelId ?? null;
  if (levelId !== null && (typeof levelId !== 'string' || !levelId || levelId.length > 64)) throw badRequest('levelId — id уровня или null.');
  return res.json(await groupsService.setLevel(req.authUser!.id, param(req, 'groupId'), levelId));
};
