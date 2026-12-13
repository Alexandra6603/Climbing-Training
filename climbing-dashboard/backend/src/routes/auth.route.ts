import { Router, type Request, type Response } from 'express';
import { prisma } from '../db/prisma.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { validateTelegramInitData } from '../auth/telegram.js';
import { createSession, publicUser } from '../auth/session.js';
import {
  PROVIDER_TELEGRAM,
  addPasswordIdentity,
  changePassword,
  listIdentities,
  loginWithPassword,
  registerWithPassword,
  upsertTelegramUser,
  type TelegramProfile,
} from '../auth/identities.js';
import { createTelegramLinkCode, linkTelegramAccount } from '../auth/telegram-link.js';
import {
  requestPasswordReset,
  resendVerificationForUser,
  resetPassword,
  sendVerificationEmail,
  verifyEmail,
} from '../auth/email-flows.js';
import { HttpError } from '../http/errors.js';
import type { User } from '../generated/prisma/client.js';
import { timersService } from '../services/timers.service.js';
import { isLanguage, requestLanguage } from '../i18n/language.js';

export const authRouter = Router();

async function sendSession(req: Request, res: Response, user: User, status = 200) {
  const session = await createSession(user.id);
  await timersService.ensureDefaults(user.id, isLanguage(user.language) ? user.language : requestLanguage(req));
  return res.status(status).json({
    token: session.token,
    expiresAt: session.expiresAt,
    user: publicUser(user),
  });
}

/** Проверяет подпись initData и достаёт профиль Telegram. */
function readTelegramProfile(initData: unknown): TelegramProfile {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (typeof initData !== 'string' || !initData || initData.length > 16_384) {
    throw new HttpError(400, 'Не переданы данные авторизации Telegram.');
  }
  if (!botToken) throw new HttpError(503, 'Вход через Telegram не настроен на сервере.');

  let telegramUser;
  try {
    telegramUser = validateTelegramInitData(initData, botToken);
  } catch {
    throw new HttpError(401, 'Не удалось проверить авторизацию Telegram.');
  }

  const adminIds = new Set(
    (process.env.TELEGRAM_ADMIN_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean),
  );
  const telegramId = String(telegramUser.id);
  return {
    telegramId,
    username: telegramUser.username ?? null,
    firstName: telegramUser.first_name,
    lastName: telegramUser.last_name ?? null,
    photoUrl: telegramUser.photo_url ?? null,
    isAdmin: adminIds.has(telegramId),
  };
}

authRouter.post('/telegram', async (req, res) => {
  const user = await upsertTelegramUser(readTelegramProfile(req.body?.initData));
  return sendSession(req, res, user);
});

/** Мини-приложение открыли по ссылке «Подключить Telegram» из профиля. */
authRouter.post('/telegram/link', async (req, res) => {
  const profile = readTelegramProfile(req.body?.initData);
  const user = await linkTelegramAccount(req.body?.code, profile);
  return sendSession(req, res, user);
});

authRouter.post('/telegram/link-code', requireAuth, async (req, res) => {
  res.status(201).json(await createTelegramLinkCode(req.authUser!.id));
});

authRouter.post('/register', async (req, res) => {
  const user = await registerWithPassword({
    email: req.body?.email,
    password: req.body?.password,
    firstName: req.body?.firstName,
    language: requestLanguage(req),
  });
  // Письмо отправляем в фоне: регистрация не должна падать из-за почтового сервиса.
  sendVerificationEmail(req.body?.email, new Date(), requestLanguage(req)).catch((error) => console.error('[mail] verification failed', error));
  return sendSession(req, res, user, 201);
});

authRouter.post('/verify-email', async (req, res) => {
  await verifyEmail(req.body?.token);
  return res.status(204).send();
});

authRouter.post('/password/forgot', (req, res) => {
  // Отвечаем сразу и одинаково: ни текст, ни время ответа не выдают, есть ли такая почта.
  requestPasswordReset(req.body?.email, new Date(), requestLanguage(req)).catch((error) => console.error('[mail] password reset failed', error));
  return res.status(204).send();
});

authRouter.post('/password/reset', async (req, res) => {
  const user = await resetPassword(req.body?.token, req.body?.password);
  return sendSession(req, res, user);
});

authRouter.post('/login', async (req, res) => {
  const user = await loginWithPassword({ email: req.body?.email, password: req.body?.password });
  return sendSession(req, res, user);
});

authRouter.post('/dev', async (req, res) => {
  const origin = req.get('origin') ?? '';
  const isLocalOrigin = /^http:\/\/(localhost|127\.0\.0\.1):5173$/.test(origin);
  if (process.env.NODE_ENV === 'production' || process.env.DEV_AUTH_ENABLED !== 'true' || !isLocalOrigin) {
    return res.status(404).json({ message: 'Не найдено.' });
  }

  // Два локальных аккаунта, чтобы проверять связку тренер ↔ скалолаз (группы, приглашения).
  const isTrainer = req.body?.role === 'TRAINER';
  const telegramId = isTrainer ? 'local-dev-trainer' : 'local-dev-user';
  const identity = await prisma.userIdentity.findUnique({
    where: { provider_providerId: { provider: PROVIDER_TELEGRAM, providerId: telegramId } },
    include: { user: true },
  });
  const user = identity?.user ?? await prisma.user.create({
    data: {
      username: isTrainer ? 'local_trainer' : 'local_dev',
      firstName: isTrainer ? 'Локальный тренер' : 'Локальный тестовый аккаунт',
      profileType: isTrainer ? 'TRAINER' : 'CLIMBER',
      isAdmin: true,
      identities: { create: { provider: PROVIDER_TELEGRAM, providerId: telegramId } },
    },
  });
  return sendSession(req, res, user);
});

authRouter.get('/me', requireAuth, (req, res) => res.json({ user: req.authUser }));

authRouter.get('/identities', requireAuth, async (req, res) => {
  res.json({ identities: await listIdentities(req.authUser!.id) });
});

authRouter.post('/identities/password', requireAuth, async (req, res) => {
  const email = await addPasswordIdentity(req.authUser!.id, { email: req.body?.email, password: req.body?.password });
  sendVerificationEmail(email, new Date(), requestLanguage(req)).catch((error) => console.error('[mail] verification failed', error));
  res.status(201).json({ identities: await listIdentities(req.authUser!.id) });
});

authRouter.post('/verify-email/resend', requireAuth, async (req, res) => {
  const result = await resendVerificationForUser(req.authUser!.id, new Date(), requestLanguage(req));
  if (result === 'cooldown') throw new HttpError(429, 'Письмо уже отправлено. Повторить можно через минуту.');
  if (result === 'verified') throw new HttpError(409, 'Почта уже подтверждена.');
  if (result === 'missing') throw new HttpError(400, 'К аккаунту не привязана почта.');
  res.status(204).send();
});

authRouter.post('/password/change', requireAuth, async (req, res) => {
  await changePassword(req.authUser!.id, req.authTokenHash!, {
    currentPassword: req.body?.currentPassword,
    newPassword: req.body?.newPassword,
  });
  res.status(204).send();
});

authRouter.put('/profile-type', requireAuth, async (req, res) => {
  const profileType = req.body?.profileType;
  if (profileType !== 'CLIMBER' && profileType !== 'TRAINER') {
    return res.status(400).json({ message: 'Роль должна быть CLIMBER или TRAINER.' });
  }

  const currentUser = await prisma.user.findUnique({ where: { id: req.authUser!.id } });
  if (!currentUser) return res.status(401).json({ message: 'Пользователь не найден.' });
  if (currentUser.profileType) {
    return res.status(409).json({ message: 'Роль уже выбрана.' });
  }

  const user = await prisma.user.update({
    where: { id: currentUser.id },
    data: { profileType },
  });
  return res.json({ user: publicUser(user) });
});

/** Язык интерфейса и писем. Сохраняется в профиле, чтобы совпадал в Telegram и в браузере. */
authRouter.put('/language', requireAuth, async (req, res) => {
  const language = req.body?.language;
  if (!isLanguage(language)) return res.status(400).json({ message: 'Неизвестный язык.' });
  const user = await prisma.user.update({ where: { id: req.authUser!.id }, data: { language } });
  return res.json({ user: publicUser(user) });
});

authRouter.post('/logout', requireAuth, async (req, res) => {
  await prisma.authSession.deleteMany({ where: { tokenHash: req.authTokenHash! } });
  return res.status(204).send();
});
