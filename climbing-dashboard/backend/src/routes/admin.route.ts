import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth } from '../auth/auth.middleware.js';
import { normalizeEmail } from '../auth/identities.js';
import { badRequest, forbidden } from '../http/errors.js';
import { mailStatus, sendMail } from '../mail/mailer.js';
import { getSummary, parseSummaryOptions } from '../services/analytics.service.js';

/** Раздел администратора: аналитика и проверка почты. Администратор — Telegram ID из TELEGRAM_ADMIN_IDS. */
export const adminRouter = Router();

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.authUser?.isAdmin) throw forbidden();
  next();
}

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/analytics', async (req, res) => {
  res.json(await getSummary(parseSummaryOptions(req.query)));
});

adminRouter.get('/mail', (_req, res) => {
  res.json(mailStatus());
});

/** Тестовое письмо: проверить ключ Resend и домен отправителя прямо с боевого сервера. */
adminRouter.post('/mail/test', async (req, res) => {
  const to = normalizeEmail(req.body?.to);
  if (!to) throw badRequest('Укажи почту получателя.');
  try {
    await sendMail({
      to,
      subject: 'Crux: тестовое письмо',
      text: 'Почта настроена: это письмо отправлено из настроек Crux.',
      html: '<p>Почта настроена: это письмо отправлено из настроек Crux.</p>',
    });
  } catch (error) {
    // Администратору показываем причину целиком — ради этого кнопка и нужна.
    return res.status(502).json({ message: error instanceof Error ? error.message : String(error) });
  }
  res.status(204).send();
});
