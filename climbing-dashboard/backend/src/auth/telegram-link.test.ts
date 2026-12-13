import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../db/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import { hashSessionToken } from './session.js';
import { LINK_CODE_TTL_MS, createTelegramLinkCode, linkTelegramAccount } from './telegram-link.js';

vi.mock('../db/prisma.js', () => ({
  prisma: {
    user: { update: vi.fn() },
    userIdentity: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
    telegramLinkCode: { findUnique: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
    $transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
  },
}));

const identities = vi.mocked(prisma.userIdentity);
const codes = vi.mocked(prisma.telegramLinkCode);
const users = vi.mocked(prisma.user);
const now = new Date('2026-12-12T12:00:00Z');
const CODE = 'abcdefghijklmnopqrstuvwx';

const owner = { id: 'user-1', firstName: 'Алекс', username: null, lastName: null, photoUrl: null, isAdmin: false };
const record = () => ({ userId: 'user-1', expiresAt: new Date(now.getTime() + 1000), user: owner });
const profile = {
  telegramId: '42', username: 'climber', firstName: 'Telegram-имя', lastName: null, photoUrl: 'https://t.me/p.jpg', isAdmin: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  codes.deleteMany.mockResolvedValue({ count: 1 });
  identities.findFirst.mockResolvedValue(null);
  identities.findUnique.mockResolvedValue(null);
  users.update.mockImplementation((({ data }: { data: object }) => Promise.resolve({ ...owner, ...data })) as never);
});

describe('createTelegramLinkCode', () => {
  it('код годится для start_param, в базе только хеш, живёт 10 минут', async () => {
    const { code, expiresAt } = await createTelegramLinkCode('user-1', now);
    expect(`link_${code}`).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
    expect(expiresAt).toEqual(new Date(now.getTime() + LINK_CODE_TTL_MS));
    expect(codes.create).toHaveBeenCalledWith({
      data: { codeHash: hashSessionToken(code), userId: 'user-1', expiresAt, createdAt: now },
    });
    expect(codes.deleteMany).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
  });

  it('Telegram уже подключён — 409', async () => {
    identities.findFirst.mockResolvedValue({ id: 'tg' } as never);
    await expect(createTelegramLinkCode('user-1', now)).rejects.toMatchObject({ status: 409 });
  });
});

describe('linkTelegramAccount', () => {
  it('привязывает Telegram, имя из регистрации не трогает, недостающее берёт из Telegram', async () => {
    codes.findUnique.mockResolvedValue(record() as never);
    const user = await linkTelegramAccount(CODE, profile, now);

    expect(identities.create).toHaveBeenCalledWith({ data: { userId: 'user-1', provider: 'telegram', providerId: '42' } });
    expect(user).toMatchObject({ id: 'user-1', firstName: 'Алекс', username: 'climber', photoUrl: 'https://t.me/p.jpg' });
    expect(codes.deleteMany).toHaveBeenCalledWith({ where: { codeHash: hashSessionToken(CODE), expiresAt: { gt: now } } });
  });

  it('у Telegram уже есть другой аккаунт — 409, код не тратится', async () => {
    codes.findUnique.mockResolvedValue(record() as never);
    identities.findUnique.mockResolvedValue({ userId: 'someone-else' } as never);
    await expect(linkTelegramAccount(CODE, profile, now))
      .rejects.toMatchObject({ status: 409, message: 'Этот Telegram уже привязан к другому аккаунту Crux.' });
    expect(codes.deleteMany).not.toHaveBeenCalled();
    expect(identities.create).not.toHaveBeenCalled();
  });

  it('повторное открытие ссылки тем же Telegram — просто вход в аккаунт', async () => {
    codes.findUnique.mockResolvedValue(record() as never);
    identities.findUnique.mockResolvedValue({ userId: 'user-1' } as never);
    await expect(linkTelegramAccount(CODE, profile, now)).resolves.toBe(owner);
    expect(identities.create).not.toHaveBeenCalled();
  });

  it('просроченный, неизвестный, кривой или уже использованный код — 400', async () => {
    codes.findUnique.mockResolvedValueOnce({ ...record(), expiresAt: now } as never);
    await expect(linkTelegramAccount(CODE, profile, now)).rejects.toMatchObject({ status: 400 });
    codes.findUnique.mockResolvedValueOnce(null);
    await expect(linkTelegramAccount(CODE, profile, now)).rejects.toMatchObject({ status: 400 });
    await expect(linkTelegramAccount('bad code!', profile, now)).rejects.toMatchObject({ status: 400 });
    codes.findUnique.mockResolvedValueOnce(record() as never);
    codes.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(linkTelegramAccount(CODE, profile, now)).rejects.toMatchObject({ status: 400 });
    expect(identities.create).not.toHaveBeenCalled();
  });

  it('гонка: тот же Telegram параллельно создал аккаунт — 409', async () => {
    codes.findUnique.mockResolvedValue(record() as never);
    identities.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'test' }),
    );
    await expect(linkTelegramAccount(CODE, profile, now)).rejects.toMatchObject({ status: 409 });
  });
});
