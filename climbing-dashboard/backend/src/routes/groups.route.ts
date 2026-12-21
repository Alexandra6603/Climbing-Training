import { Router } from 'express';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import {
  createGroup, deleteGroup, getGroup, joinByInvite, listGroups, previewInvite,
  regenerateInvite, removeMember, renameGroup, setGroupLevel,
} from '../controllers/groups.controller.js';

export const groupsRouter = Router();
groupsRouter.use(requireAuth);

groupsRouter.get('/', listGroups);
groupsRouter.get('/:groupId', getGroup);
groupsRouter.post('/', requireRole('TRAINER'), createGroup);
groupsRouter.put('/:groupId', requireRole('TRAINER'), renameGroup);
groupsRouter.put('/:groupId/level', requireRole('TRAINER'), setGroupLevel);
groupsRouter.post('/:groupId/invite', requireRole('TRAINER'), regenerateInvite);
groupsRouter.delete('/:groupId', requireRole('TRAINER'), deleteGroup);
// Тренер убирает участника, скалолаз выходит сам — права проверяет сервис.
groupsRouter.delete('/:groupId/members/:userId', removeMember);

export const invitesRouter = Router();
invitesRouter.use(requireAuth);

invitesRouter.get('/:code', previewInvite);
// Вступить может и тренер — он тоже ходит на тренировки к другим тренерам.
invitesRouter.post('/:code/join', joinByInvite);
