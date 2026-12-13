import { prisma } from '../db/prisma.js';
import { Prisma, type User } from '../generated/prisma/client.js';
import { HttpError, badRequest, conflict } from '../http/errors.js';
import type { Language } from '../i18n/language.js';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  getDummyHash,
  hashPassword,
  needsRehash,
  verifyPassword,
} from './password.js';

export const PROVIDER_TELEGRAM = 'telegram';
export const PROVIDER_PASSWORD = 'password';

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

export type TelegramProfile = {
  telegramId: string;
  username: string | null;
  firstName: string;
  lastName: string | null;
  photoUrl: string | null;
  isAdmin: boolean;
};

/**
 * Находит пользователя по Telegram ID или создаёт нового.
 * Имя и фамилия берутся из Telegram только при создании аккаунта: дальше они принадлежат
 * пользователю (например, заданы при регистрации по почте). Ник, фото и админство обновляются.
 */
export async function upsertTelegramUser({ telegramId, ...profile }: TelegramProfile, retried = false): Promise<User> {
  const identity = await prisma.userIdentity.findUnique({
    where: { provider_providerId: { provider: PROVIDER_TELEGRAM, providerId: telegramId } },
  });
  if (identity) {
    const { username, photoUrl, isAdmin } = profile;
    return prisma.user.update({ where: { id: identity.userId }, data: { username, photoUrl, isAdmin } });
  }

  try {
    return await prisma.user.create({
      data: { ...profile, identities: { create: { provider: PROVIDER_TELEGRAM, providerId: telegramId } } },
    });
  } catch (error) {
    // Два первых входа одновременно: второй запрос упирается в уникальность и находит уже созданного.
    if (isUniqueViolation(error) && !retried) return upsertTelegramUser({ telegramId, ...profile }, true);
    throw error;
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: unknown) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && EMAIL_PATTERN.test(email) ? email : null;
}

export function validatePassword(value: unknown): string {
  if (typeof value !== 'string' || value.length < PASSWORD_MIN_LENGTH) {
    throw badRequest(`Пароль должен быть не короче ${PASSWORD_MIN_LENGTH} символов.`);
  }
  if (value.length > PASSWORD_MAX_LENGTH) {
    throw badRequest(`Пароль должен быть не длиннее ${PASSWORD_MAX_LENGTH} символов.`);
  }
  return value;
}

export async function registerWithPassword(input: { email: unknown; password: unknown; firstName: unknown; language?: Language }) {
  const email = normalizeEmail(input.email);
  if (!email) throw badRequest('Укажи корректную почту.');
  const password = validatePassword(input.password);
  const firstName = typeof input.firstName === 'string' ? input.firstName.trim() : '';
  if (!firstName || firstName.length > 64) throw badRequest('Укажи имя (до 64 символов).');

  const passwordHash = await hashPassword(password);
  try {
    return await prisma.user.create({
      data: {
        firstName,
        language: input.language ?? null,
        identities: { create: { provider: PROVIDER_PASSWORD, providerId: email, passwordHash } },
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict('Эта почта уже зарегистрирована. Попробуй войти.');
    throw error;
  }
}

/**
 * Простое ограничение попыток входа в памяти процесса: не больше LOGIN_MAX_FAILURES
 * неудачных попыток на одну почту за окно. При нескольких инстансах бэкенда счётчик
 * у каждого свой — тогда стоит перенести его в базу или Redis.
 */
const LOGIN_MAX_FAILURES = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const loginFailures = new Map<string, { count: number; resetAt: number }>();

function assertNotLocked(email: string, now: number) {
  const entry = loginFailures.get(email);
  if (entry && entry.resetAt <= now) loginFailures.delete(email);
  else if (entry && entry.count >= LOGIN_MAX_FAILURES) {
    throw new HttpError(429, 'Слишком много попыток входа. Попробуй через 15 минут.');
  }
}

function recordFailure(email: string, now: number) {
  const entry = loginFailures.get(email);
  if (entry && entry.resetAt > now) entry.count += 1;
  else loginFailures.set(email, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
}

export const resetLoginFailures = () => loginFailures.clear();

const INVALID_CREDENTIALS = 'Неверная почта или пароль.';

export async function loginWithPassword(input: { email: unknown; password: unknown }, now = Date.now()) {
  const email = normalizeEmail(input.email);
  const password = typeof input.password === 'string' ? input.password : '';
  if (!email || !password || password.length > PASSWORD_MAX_LENGTH) {
    throw new HttpError(401, INVALID_CREDENTIALS);
  }
  assertNotLocked(email, now);

  const identity = await prisma.userIdentity.findUnique({
    where: { provider_providerId: { provider: PROVIDER_PASSWORD, providerId: email } },
    include: { user: true },
  });
  const valid = await verifyPassword(password, identity?.passwordHash ?? await getDummyHash());
  if (!identity || !valid) {
    recordFailure(email, now);
    throw new HttpError(401, INVALID_CREDENTIALS);
  }

  loginFailures.delete(email);
  if (needsRehash(identity.passwordHash!)) {
    await prisma.userIdentity.update({
      where: { id: identity.id },
      data: { passwordHash: await hashPassword(password) },
    });
  }
  return identity.user;
}

export type IdentitySummary =
  | { provider: typeof PROVIDER_TELEGRAM }
  | { provider: typeof PROVIDER_PASSWORD; email: string; verified: boolean };

/** Способы входа для страницы профиля. Telegram ID наружу не отдаём — он не нужен интерфейсу. */
export async function listIdentities(userId: string): Promise<IdentitySummary[]> {
  const identities = await prisma.userIdentity.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    select: { provider: true, providerId: true, verifiedAt: true },
  });
  return identities.flatMap((identity): IdentitySummary[] => {
    if (identity.provider === PROVIDER_PASSWORD) {
      return [{ provider: PROVIDER_PASSWORD, email: identity.providerId, verified: identity.verifiedAt !== null }];
    }
    if (identity.provider === PROVIDER_TELEGRAM) return [{ provider: PROVIDER_TELEGRAM }];
    return [];
  });
}

const findUserPasswordIdentity = (userId: string) =>
  prisma.userIdentity.findFirst({ where: { userId, provider: PROVIDER_PASSWORD } });

/** Добавляет вход по почте к уже существующему аккаунту (например, к Telegram-аккаунту). */
export async function addPasswordIdentity(userId: string, input: { email: unknown; password: unknown }) {
  const email = normalizeEmail(input.email);
  if (!email) throw badRequest('Укажи корректную почту.');
  const password = validatePassword(input.password);
  if (await findUserPasswordIdentity(userId)) throw conflict('Почта уже добавлена к аккаунту.');

  const passwordHash = await hashPassword(password);
  try {
    await prisma.userIdentity.create({
      data: { userId, provider: PROVIDER_PASSWORD, providerId: email, passwordHash },
    });
  } catch (error) {
    // Аккаунты не сливаем: почта другого аккаунта остаётся за ним.
    if (isUniqueViolation(error)) throw conflict('Эта почта уже используется другим аккаунтом.');
    throw error;
  }
  return email;
}

/**
 * Меняет пароль, зная текущий. Неудачные попытки считаются вместе с попытками входа,
 * чтобы угнанную сессию нельзя было использовать для подбора пароля.
 * Все сессии, кроме текущей, завершаются.
 */
export async function changePassword(
  userId: string,
  currentSessionHash: string,
  input: { currentPassword: unknown; newPassword: unknown },
  now = Date.now(),
) {
  const identity = await findUserPasswordIdentity(userId);
  if (!identity?.passwordHash) throw badRequest('У аккаунта нет входа по почте.');
  const newPassword = validatePassword(input.newPassword);
  const currentPassword = typeof input.currentPassword === 'string' ? input.currentPassword : '';

  assertNotLocked(identity.providerId, now);
  if (!currentPassword || currentPassword.length > PASSWORD_MAX_LENGTH
    || !await verifyPassword(currentPassword, identity.passwordHash)) {
    recordFailure(identity.providerId, now);
    throw badRequest('Текущий пароль неверный.');
  }
  loginFailures.delete(identity.providerId);

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.userIdentity.update({ where: { id: identity.id }, data: { passwordHash } }),
    prisma.authSession.deleteMany({ where: { userId, tokenHash: { not: currentSessionHash } } }),
  ]);
}
