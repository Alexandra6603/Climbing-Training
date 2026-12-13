import { randomBytes } from 'node:crypto';
import { prisma } from '../db/prisma.js';
import { badRequest } from '../http/errors.js';
import { appUrl, sendMail } from '../mail/mailer.js';
import { resetPasswordMessage, verifyEmailMessage } from '../mail/templates.js';
import { PROVIDER_PASSWORD, normalizeEmail, validatePassword } from './identities.js';
import { hashPassword } from './password.js';
import { hashSessionToken } from './session.js';
import { isLanguage, type Language } from '../i18n/language.js';

/** Язык письма: выбранный в профиле, иначе язык запроса. */
const mailLanguage = (stored: string | null, fallback: Language): Language => (isLanguage(stored) ? stored : fallback);

export const PURPOSE_VERIFY = 'VERIFY_EMAIL';
export const PURPOSE_RESET = 'RESET_PASSWORD';
type Purpose = typeof PURPOSE_VERIFY | typeof PURPOSE_RESET;

const TTL_MS: Record<Purpose, number> = {
  [PURPOSE_VERIFY]: 24 * 60 * 60 * 1000,
  [PURPOSE_RESET]: 60 * 60 * 1000,
};
/** Не чаще одного письма в минуту на почту — чтобы форму «забыли пароль» нельзя было превратить в спам-пушку. */
const RESEND_COOLDOWN_MS = 60 * 1000;
const INVALID_LINK = 'Ссылка недействительна или устарела. Запроси новую.';

const findPasswordIdentity = (email: string) =>
  prisma.userIdentity.findUnique({
    where: { provider_providerId: { provider: PROVIDER_PASSWORD, providerId: email } },
    include: { user: true },
  });

/** Создаёт новую ссылку; предыдущие ссылки того же типа перестают работать. null — если письмо недавно уже ушло. */
async function issueToken(identityId: string, purpose: Purpose, now: Date) {
  const latest = await prisma.emailToken.findFirst({
    where: { identityId, purpose },
    orderBy: { createdAt: 'desc' },
  });
  if (latest && now.getTime() - latest.createdAt.getTime() < RESEND_COOLDOWN_MS) return null;

  const token = randomBytes(32).toString('base64url');
  await prisma.$transaction([
    prisma.emailToken.deleteMany({ where: { identityId, purpose } }),
    prisma.emailToken.create({
      data: {
        tokenHash: hashSessionToken(token),
        identityId,
        purpose,
        createdAt: now,
        expiresAt: new Date(now.getTime() + TTL_MS[purpose]),
      },
    }),
  ]);
  return token;
}

/** Гасит ссылку и возвращает её способ входа. Повторно та же ссылка не сработает. */
async function consumeToken(token: unknown, purpose: Purpose, now: Date) {
  if (typeof token !== 'string' || !token || token.length > 200) throw badRequest(INVALID_LINK);
  const tokenHash = hashSessionToken(token);
  const record = await prisma.emailToken.findUnique({ where: { tokenHash } });
  if (!record || record.purpose !== purpose || record.expiresAt <= now) throw badRequest(INVALID_LINK);

  // deleteMany с условиями: из двух одновременных запросов с одной ссылкой пройдёт только один.
  const { count } = await prisma.emailToken.deleteMany({ where: { tokenHash, purpose, expiresAt: { gt: now } } });
  if (count !== 1) throw badRequest(INVALID_LINK);
  return record.identityId;
}

export type VerificationResult = 'sent' | 'cooldown' | 'verified' | 'missing';

export async function sendVerificationEmail(emailInput: unknown, now = new Date(), language: Language = 'ru'): Promise<VerificationResult> {
  const email = normalizeEmail(emailInput);
  if (!email) return 'missing';
  const identity = await findPasswordIdentity(email);
  if (!identity) return 'missing';
  if (identity.verifiedAt) return 'verified';
  const token = await issueToken(identity.id, PURPOSE_VERIFY, now);
  if (!token) return 'cooldown';
  await sendMail(verifyEmailMessage(email, identity.user.firstName, `${appUrl()}/verify-email?token=${token}`, mailLanguage(identity.user.language, language)));
  return 'sent';
}

/** «Прислать письмо ещё раз» из профиля. */
export async function resendVerificationForUser(userId: string, now = new Date(), language: Language = 'ru') {
  const identity = await prisma.userIdentity.findFirst({ where: { userId, provider: PROVIDER_PASSWORD } });
  if (!identity) return 'missing' as const;
  return sendVerificationEmail(identity.providerId, now, language);
}

/** Молча ничего не делает для неизвестной почты: ответ не должен выдавать, кто зарегистрирован. */
export async function requestPasswordReset(emailInput: unknown, now = new Date(), language: Language = 'ru') {
  const email = normalizeEmail(emailInput);
  if (!email) return;
  const identity = await findPasswordIdentity(email);
  if (!identity) return;
  const token = await issueToken(identity.id, PURPOSE_RESET, now);
  if (!token) return;
  await sendMail(resetPasswordMessage(email, `${appUrl()}/reset-password?token=${token}`, mailLanguage(identity.user.language, language)));
}

export async function verifyEmail(token: unknown, now = new Date()) {
  const identityId = await consumeToken(token, PURPOSE_VERIFY, now);
  await prisma.userIdentity.update({ where: { id: identityId }, data: { verifiedAt: now } });
}

/**
 * Задаёт новый пароль по ссылке из письма. Все прежние сессии пользователя завершаются:
 * если пароль сбрасывают из-за взлома, злоумышленник теряет доступ.
 */
export async function resetPassword(token: unknown, passwordInput: unknown, now = new Date()) {
  // Сначала проверяем пароль — иначе слишком короткий пароль «сжёг» бы ссылку.
  const password = validatePassword(passwordInput);
  const identityId = await consumeToken(token, PURPOSE_RESET, now);
  const passwordHash = await hashPassword(password);

  const [identity] = await prisma.$transaction([
    prisma.userIdentity.update({
      where: { id: identityId },
      // Письмо дошло и ссылку открыли — значит, почта настоящая.
      data: { passwordHash, verifiedAt: now },
      include: { user: true },
    }),
    prisma.emailToken.deleteMany({ where: { identityId } }),
  ]);
  await prisma.authSession.deleteMany({ where: { userId: identity.userId } });
  return identity.user;
}
