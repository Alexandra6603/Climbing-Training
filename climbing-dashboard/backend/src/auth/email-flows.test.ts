import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../db/prisma.js';
import { sendMail } from '../mail/mailer.js';
import { requestPasswordReset, resetPassword, sendVerificationEmail, verifyEmail } from './email-flows.js';
import { verifyPassword } from './password.js';
import { hashSessionToken } from './session.js';

vi.mock('../db/prisma.js', () => ({
  prisma: {
    userIdentity: { findUnique: vi.fn(), update: vi.fn() },
    emailToken: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
    authSession: { deleteMany: vi.fn() },
    $transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
  },
}));
vi.mock('../mail/mailer.js', () => ({ sendMail: vi.fn(), appUrl: () => 'https://app.test' }));

const identities = vi.mocked(prisma.userIdentity);
const tokens = vi.mocked(prisma.emailToken);
const mail = vi.mocked(sendMail);
const now = new Date('2026-12-12T12:00:00Z');
const user = { id: 'user-1', firstName: 'Алекс', profileType: null };
const identity = { id: 'identity-1', userId: 'user-1', verifiedAt: null, user };

beforeEach(() => {
  vi.clearAllMocks();
  tokens.findFirst.mockResolvedValue(null);
  tokens.deleteMany.mockResolvedValue({ count: 1 });
});

/** Токен из ссылки последнего отправленного письма. */
const linkToken = () => new URL(mail.mock.calls.at(-1)![0].text.match(/https:\/\/\S+/)![0]).searchParams.get('token')!;

describe('requestPasswordReset', () => {
  it('шлёт ссылку, а в базе хранит только хеш токена', async () => {
    identities.findUnique.mockResolvedValue(identity as never);
    await requestPasswordReset(' Alex@Example.com ', now);

    expect(mail).toHaveBeenCalledWith(expect.objectContaining({ to: 'alex@example.com' }));
    const token = linkToken();
    expect(mail.mock.calls[0][0].text).toContain('https://app.test/reset-password?token=');
    const { data } = tokens.create.mock.calls[0][0] as { data: Record<string, unknown> };
    expect(data).toMatchObject({ tokenHash: hashSessionToken(token), purpose: 'RESET_PASSWORD', identityId: 'identity-1' });
    expect(data.expiresAt).toEqual(new Date(now.getTime() + 60 * 60 * 1000));
    // Старые ссылки сброса гаснут.
    expect(tokens.deleteMany).toHaveBeenCalledWith({ where: { identityId: 'identity-1', purpose: 'RESET_PASSWORD' } });
  });

  it('неизвестная почта — тихо ничего не делает', async () => {
    identities.findUnique.mockResolvedValue(null);
    await requestPasswordReset('ghost@example.com', now);
    expect(mail).not.toHaveBeenCalled();
  });

  it('не чаще одного письма в минуту', async () => {
    identities.findUnique.mockResolvedValue(identity as never);
    tokens.findFirst.mockResolvedValue({ createdAt: new Date(now.getTime() - 30_000) } as never);
    await requestPasswordReset('alex@example.com', now);
    expect(mail).not.toHaveBeenCalled();
  });
});

describe('sendVerificationEmail', () => {
  it('уже подтверждённой почте письмо не шлёт', async () => {
    identities.findUnique.mockResolvedValue({ ...identity, verifiedAt: now } as never);
    await sendVerificationEmail('alex@example.com', now);
    expect(mail).not.toHaveBeenCalled();
  });

  it('шлёт ссылку на /verify-email', async () => {
    identities.findUnique.mockResolvedValue(identity as never);
    await sendVerificationEmail('alex@example.com', now);
    expect(mail.mock.calls[0][0].text).toContain('https://app.test/verify-email?token=');
  });
});

describe('verifyEmail', () => {
  const record = { identityId: 'identity-1', purpose: 'VERIFY_EMAIL', expiresAt: new Date(now.getTime() + 1000) };

  it('гасит ссылку и отмечает почту подтверждённой', async () => {
    tokens.findUnique.mockResolvedValue(record as never);
    await verifyEmail('raw-token', now);
    expect(tokens.findUnique).toHaveBeenCalledWith({ where: { tokenHash: hashSessionToken('raw-token') } });
    expect(identities.update).toHaveBeenCalledWith({ where: { id: 'identity-1' }, data: { verifiedAt: now } });
  });

  it('просроченная, чужого типа или уже использованная ссылка — 400', async () => {
    tokens.findUnique.mockResolvedValueOnce({ ...record, expiresAt: now } as never);
    await expect(verifyEmail('t', now)).rejects.toMatchObject({ status: 400 });
    tokens.findUnique.mockResolvedValueOnce({ ...record, purpose: 'RESET_PASSWORD' } as never);
    await expect(verifyEmail('t', now)).rejects.toMatchObject({ status: 400 });
    tokens.findUnique.mockResolvedValueOnce(record as never);
    tokens.deleteMany.mockResolvedValueOnce({ count: 0 }); // параллельный запрос успел первым
    await expect(verifyEmail('t', now)).rejects.toMatchObject({ status: 400 });
    expect(identities.update).not.toHaveBeenCalled();
  });
});

describe('resetPassword', () => {
  const record = { identityId: 'identity-1', purpose: 'RESET_PASSWORD', expiresAt: new Date(now.getTime() + 1000) };

  it('меняет пароль, подтверждает почту и завершает все сессии', async () => {
    tokens.findUnique.mockResolvedValue(record as never);
    identities.update.mockResolvedValue(identity as never);

    await expect(resetPassword('raw-token', 'new-password-1', now)).resolves.toBe(user);
    const { data } = identities.update.mock.calls[0][0] as { data: { passwordHash: string; verifiedAt: Date } };
    expect(await verifyPassword('new-password-1', data.passwordHash)).toBe(true);
    expect(data.verifiedAt).toBe(now);
    expect(prisma.authSession.deleteMany).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
  });

  it('короткий пароль — 400, и ссылка остаётся рабочей', async () => {
    await expect(resetPassword('raw-token', 'short', now)).rejects.toMatchObject({ status: 400 });
    expect(tokens.findUnique).not.toHaveBeenCalled();
    expect(tokens.deleteMany).not.toHaveBeenCalled();
  });
});
