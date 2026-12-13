import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../db/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  addPasswordIdentity,
  changePassword,
  listIdentities,
  loginWithPassword,
  normalizeEmail,
  registerWithPassword,
  resetLoginFailures,
  upsertTelegramUser,
} from './identities.js';
import { hashPassword } from './password.js';

vi.mock('../db/prisma.js', () => ({
  prisma: {
    user: { create: vi.fn(), update: vi.fn() },
    userIdentity: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    authSession: { deleteMany: vi.fn() },
    $transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
  },
}));

const users = vi.mocked(prisma.user);
const identities = vi.mocked(prisma.userIdentity);
const user = { id: 'user-1', firstName: 'Алекс' };

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'test' });

let storedHash: string;

beforeEach(async () => {
  resetLoginFailures();
  storedHash ??= await hashPassword('secret-password');
  users.create.mockReset();
  users.update.mockReset();
  identities.findUnique.mockReset();
  identities.update.mockReset();
  identities.findFirst.mockReset();
  identities.create.mockReset();
  vi.mocked(prisma.authSession.deleteMany).mockReset();
});

describe('normalizeEmail', () => {
  it('обрезает пробелы и приводит к нижнему регистру', () => {
    expect(normalizeEmail('  Alex@Example.COM ')).toBe('alex@example.com');
  });
  it('отклоняет мусор', () => {
    expect(normalizeEmail('not-an-email')).toBeNull();
    expect(normalizeEmail(42)).toBeNull();
    expect(normalizeEmail(`${'a'.repeat(250)}@x.io`)).toBeNull();
  });
});

describe('registerWithPassword', () => {
  it('создаёт пользователя с хешем, а не паролем', async () => {
    users.create.mockResolvedValue(user as never);
    await registerWithPassword({ email: 'Alex@Example.com', password: 'secret-password', firstName: ' Алекс ' });
    const { data } = users.create.mock.calls[0][0] as { data: Record<string, any> };
    expect(data.firstName).toBe('Алекс');
    const identity = data.identities.create;
    expect(identity).toMatchObject({ provider: 'password', providerId: 'alex@example.com' });
    expect(identity.passwordHash).toMatch(/^scrypt\$/);
    expect(JSON.stringify(data)).not.toContain('secret-password');
  });

  it('короткий пароль — 400, в базу не ходим', async () => {
    await expect(registerWithPassword({ email: 'a@b.co', password: 'short', firstName: 'A' }))
      .rejects.toMatchObject({ status: 400 });
    expect(users.create).not.toHaveBeenCalled();
  });

  it('занятая почта — 409', async () => {
    users.create.mockRejectedValue(uniqueViolation());
    await expect(registerWithPassword({ email: 'a@b.co', password: 'secret-password', firstName: 'A' }))
      .rejects.toMatchObject({ status: 409 });
  });
});

describe('loginWithPassword', () => {
  const identity = () => ({ id: 'identity-1', passwordHash: storedHash, user });

  it('верный пароль — возвращает пользователя', async () => {
    identities.findUnique.mockResolvedValue(identity() as never);
    await expect(loginWithPassword({ email: 'ALEX@example.com', password: 'secret-password' })).resolves.toBe(user);
    expect(identities.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { provider_providerId: { provider: 'password', providerId: 'alex@example.com' } },
    }));
  });

  it('неверный пароль и неизвестная почта — одинаковый ответ 401', async () => {
    identities.findUnique.mockResolvedValueOnce(identity() as never);
    const wrong = await loginWithPassword({ email: 'alex@example.com', password: 'nope-nope' }).catch((e) => e);
    identities.findUnique.mockResolvedValueOnce(null);
    const unknown = await loginWithPassword({ email: 'ghost@example.com', password: 'nope-nope' }).catch((e) => e);
    expect(wrong).toMatchObject({ status: 401 });
    expect(unknown).toMatchObject({ status: 401, message: wrong.message });
  });

  it('после 10 неудачных попыток — 429 даже с верным паролем, через 15 минут снова можно', async () => {
    identities.findUnique.mockResolvedValue(identity() as never);
    const now = Date.now();
    for (let i = 0; i < 10; i += 1) {
      await loginWithPassword({ email: 'alex@example.com', password: 'wrong-pass' }, now).catch(() => undefined);
    }
    await expect(loginWithPassword({ email: 'alex@example.com', password: 'secret-password' }, now))
      .rejects.toMatchObject({ status: 429 });
    await expect(loginWithPassword({ email: 'alex@example.com', password: 'secret-password' }, now + 15 * 60 * 1000 + 1))
      .resolves.toBe(user);
  }, 20_000);
});

describe('upsertTelegramUser', () => {
  const profile = {
    telegramId: '42', username: null, firstName: 'Алекс', lastName: null, photoUrl: null, isAdmin: false,
  };

  it('знакомый Telegram ID — обновляет ник, фото и админство, но не имя', async () => {
    identities.findUnique.mockResolvedValue({ userId: 'user-1' } as never);
    users.update.mockResolvedValue(user as never);
    await upsertTelegramUser({ ...profile, username: 'climber', photoUrl: 'https://t.me/p.jpg', isAdmin: true });
    expect(users.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { username: 'climber', photoUrl: 'https://t.me/p.jpg', isAdmin: true },
    });
    expect(users.create).not.toHaveBeenCalled();
  });

  it('новый Telegram ID — создаёт пользователя вместе со способом входа', async () => {
    identities.findUnique.mockResolvedValue(null);
    users.create.mockResolvedValue(user as never);
    await upsertTelegramUser(profile);
    expect(users.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ identities: { create: { provider: 'telegram', providerId: '42' } } }),
    });
  });

  it('гонка двух первых входов — второй находит уже созданного пользователя', async () => {
    identities.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ userId: 'user-1' } as never);
    users.create.mockRejectedValue(uniqueViolation());
    users.update.mockResolvedValue(user as never);
    await expect(upsertTelegramUser(profile)).resolves.toBe(user);
  });
});

describe('listIdentities', () => {
  it('отдаёт почту и статус подтверждения, но не Telegram ID', async () => {
    identities.findMany.mockResolvedValue([
      { provider: 'telegram', providerId: '42', verifiedAt: null },
      { provider: 'password', providerId: 'a@b.co', verifiedAt: new Date() },
    ] as never);
    const result = await listIdentities('user-1');
    expect(result).toEqual([{ provider: 'telegram' }, { provider: 'password', email: 'a@b.co', verified: true }]);
    expect(JSON.stringify(result)).not.toContain('42');
  });
});

describe('addPasswordIdentity', () => {
  it('привязывает почту с хешем пароля к текущему пользователю', async () => {
    identities.findFirst.mockResolvedValue(null);
    await expect(addPasswordIdentity('user-1', { email: ' A@B.co ', password: 'secret-password' })).resolves.toBe('a@b.co');
    const { data } = identities.create.mock.calls[0][0] as { data: Record<string, string> };
    expect(data).toMatchObject({ userId: 'user-1', provider: 'password', providerId: 'a@b.co' });
    expect(data.passwordHash).toMatch(/^scrypt\$/);
  });

  it('вторую почту не добавляет — 409', async () => {
    identities.findFirst.mockResolvedValue({ id: 'identity-1' } as never);
    await expect(addPasswordIdentity('user-1', { email: 'a@b.co', password: 'secret-password' }))
      .rejects.toMatchObject({ status: 409 });
    expect(identities.create).not.toHaveBeenCalled();
  });

  it('почта другого аккаунта — 409, аккаунты не сливаются', async () => {
    identities.findFirst.mockResolvedValue(null);
    identities.create.mockRejectedValue(uniqueViolation());
    await expect(addPasswordIdentity('user-1', { email: 'a@b.co', password: 'secret-password' }))
      .rejects.toMatchObject({ status: 409, message: 'Эта почта уже используется другим аккаунтом.' });
  });
});

describe('changePassword', () => {
  const identity = () => ({ id: 'identity-1', providerId: 'alex@example.com', passwordHash: storedHash });

  it('меняет хеш и завершает все сессии, кроме текущей', async () => {
    identities.findFirst.mockResolvedValue(identity() as never);
    await changePassword('user-1', 'current-hash', { currentPassword: 'secret-password', newPassword: 'brand-new-pass' });
    const { data } = identities.update.mock.calls[0][0] as { data: { passwordHash: string } };
    expect(data.passwordHash).not.toBe(storedHash);
    expect(prisma.authSession.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', tokenHash: { not: 'current-hash' } },
    });
  });

  it('неверный текущий пароль — 400, ничего не меняется', async () => {
    identities.findFirst.mockResolvedValue(identity() as never);
    await expect(changePassword('user-1', 'h', { currentPassword: 'wrong-pass', newPassword: 'brand-new-pass' }))
      .rejects.toMatchObject({ status: 400 });
    expect(identities.update).not.toHaveBeenCalled();
  });

  it('аккаунт без почты — 400', async () => {
    identities.findFirst.mockResolvedValue(null);
    await expect(changePassword('user-1', 'h', { currentPassword: 'x', newPassword: 'brand-new-pass' }))
      .rejects.toMatchObject({ status: 400 });
  });
});
