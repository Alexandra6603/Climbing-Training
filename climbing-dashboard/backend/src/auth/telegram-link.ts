import { randomBytes } from 'node:crypto';
import { prisma } from '../db/prisma.js';
import { Prisma, type User } from '../generated/prisma/client.js';
import { badRequest, conflict } from '../http/errors.js';
import { PROVIDER_TELEGRAM, type TelegramProfile } from './identities.js';
import { hashSessionToken } from './session.js';

/** Сколько живёт ссылка «Подключить Telegram». */
export const LINK_CODE_TTL_MS = 10 * 60 * 1000;
/** start_param у Telegram — до 64 символов [A-Za-z0-9_-]; «link_» + 24 символа укладываются. */
const CODE_PATTERN = /^[A-Za-z0-9_-]{16,48}$/;

const INVALID_CODE = 'Ссылка для подключения устарела. Создай новую в профиле.';
const TAKEN = 'Этот Telegram уже привязан к другому аккаунту Crux.';

const findTelegramIdentity = (telegramId: string) =>
  prisma.userIdentity.findUnique({
    where: { provider_providerId: { provider: PROVIDER_TELEGRAM, providerId: telegramId } },
  });

/** Выдаёт одноразовый код для ссылки в бота. Предыдущие коды пользователя гаснут. */
export async function createTelegramLinkCode(userId: string, now = new Date()) {
  const existing = await prisma.userIdentity.findFirst({ where: { userId, provider: PROVIDER_TELEGRAM } });
  if (existing) throw conflict('Telegram уже подключён к аккаунту.');

  const code = randomBytes(18).toString('base64url');
  const expiresAt = new Date(now.getTime() + LINK_CODE_TTL_MS);
  await prisma.$transaction([
    prisma.telegramLinkCode.deleteMany({ where: { userId } }),
    prisma.telegramLinkCode.create({ data: { codeHash: hashSessionToken(code), userId, expiresAt, createdAt: now } }),
  ]);
  return { code, expiresAt };
}

/**
 * Привязывает Telegram (уже проверенный по подписи initData) к аккаунту из кода и возвращает этот аккаунт.
 * Аккаунты не сливаются: если у этого Telegram уже есть свой аккаунт Crux — отказ.
 */
export async function linkTelegramAccount(
  codeInput: unknown,
  { telegramId, ...profile }: TelegramProfile,
  now = new Date(),
): Promise<User> {
  if (typeof codeInput !== 'string' || !CODE_PATTERN.test(codeInput)) throw badRequest(INVALID_CODE);
  const codeHash = hashSessionToken(codeInput);
  const record = await prisma.telegramLinkCode.findUnique({ where: { codeHash }, include: { user: true } });
  if (!record || record.expiresAt <= now) throw badRequest(INVALID_CODE);

  const existing = await findTelegramIdentity(telegramId);
  if (existing && existing.userId !== record.userId) throw conflict(TAKEN);

  // deleteMany с условием: из двух одновременных запросов с одним кодом пройдёт только один.
  const { count } = await prisma.telegramLinkCode.deleteMany({ where: { codeHash, expiresAt: { gt: now } } });
  if (count !== 1) throw badRequest(INVALID_CODE);
  if (existing) return record.user; // уже привязан к этому же аккаунту — повторное открытие ссылки

  const userHasTelegram = await prisma.userIdentity.findFirst({
    where: { userId: record.userId, provider: PROVIDER_TELEGRAM },
  });
  if (userHasTelegram) throw conflict('К аккаунту уже подключён другой Telegram.');

  try {
    await prisma.userIdentity.create({
      data: { userId: record.userId, provider: PROVIDER_TELEGRAM, providerId: telegramId },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw conflict(TAKEN);
    throw error;
  }

  // Имя из регистрации оставляем, из Telegram берём только то, чего в профиле ещё нет.
  return prisma.user.update({
    where: { id: record.userId },
    data: {
      username: record.user.username ?? profile.username,
      lastName: record.user.lastName ?? profile.lastName,
      photoUrl: record.user.photoUrl ?? profile.photoUrl,
      isAdmin: record.user.isAdmin || profile.isAdmin,
    },
  });
}
