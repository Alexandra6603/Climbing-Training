import { Router } from 'express';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createLevel, deleteLevel, listLevels, renameLevel } from '../controllers/levels.controller.js';

/** Уровни сложности — справочник тренера. */
export const levelsRouter = Router();
levelsRouter.use(requireAuth, requireRole('TRAINER'));

levelsRouter.get('/', listLevels);
levelsRouter.post('/', createLevel);
levelsRouter.put('/:levelId', renameLevel);
levelsRouter.delete('/:levelId', deleteLevel);
