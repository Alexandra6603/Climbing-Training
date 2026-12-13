import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware.js';
import { recordEvent } from '../services/analytics.service.js';

/** Сбор событий аналитики от любого вошедшего пользователя. Читать их можно только в /admin. */
export const analyticsRouter = Router();

analyticsRouter.post('/events', requireAuth, async (req, res) => {
  await recordEvent(req.authUser!.id, req.body);
  res.status(204).send();
});
