import type { NextFunction, Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requireAuth, requireRole } from './auth.middleware.js';
import { hashSessionToken } from './session.js';
import { prisma } from '../db/prisma.js';

vi.mock('../db/prisma.js', () => ({
  prisma: {
    authSession: { findUnique: vi.fn(), delete: vi.fn() },
  },
}));

const sessions = vi.mocked(prisma.authSession);

const user = {
  id: 'user-1',
  telegramId: '42',
  username: null,
  firstName: 'Алекс',
  lastName: null,
  photoUrl: null,
  profileType: 'CLIMBER',
  isAdmin: false,
  createdAt: new Date(),
};

function call(middleware: (req: Request, res: Response, next: NextFunction) => unknown, req: Partial<Request>) {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
  const next = vi.fn();
  return Promise.resolve(middleware(req as Request, res as unknown as Response, next)).then(() => ({ res, next, req }));
}

const withToken = (token: string): Partial<Request> => ({
  header: ((name: string) => (name === 'authorization' ? `Bearer ${token}` : undefined)) as Request['header'],
});

beforeEach(() => {
  sessions.findUnique.mockReset();
});

describe('requireAuth', () => {
  it('без заголовка — 401, в базу не ходим', async () => {
    const { res, next } = await call(requireAuth, { header: (() => undefined) as Request['header'] });
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
    expect(sessions.findUnique).not.toHaveBeenCalled();
  });

  it('ищет сессию по хешу токена, а не по самому токену', async () => {
    sessions.findUnique.mockResolvedValue(null);
    await call(requireAuth, withToken('raw-token'));
    expect(sessions.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { tokenHash: hashSessionToken('raw-token') },
    }));
  });

  it('неизвестный токен — 401', async () => {
    sessions.findUnique.mockResolvedValue(null);
    const { res, next } = await call(requireAuth, withToken('unknown'));
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('просроченная сессия — 401 и сессия удаляется', async () => {
    sessions.findUnique.mockResolvedValue({ tokenHash: 'h', expiresAt: new Date(Date.now() - 1000), user } as never);
    const { res, next } = await call(requireAuth, withToken('expired'));
    expect(res.status).toHaveBeenCalledWith(401);
    expect(sessions.delete).toHaveBeenCalledWith({ where: { tokenHash: 'h' } });
    expect(next).not.toHaveBeenCalled();
  });

  it('действующая сессия — пропускает и кладёт в запрос только публичные поля пользователя', async () => {
    sessions.findUnique.mockResolvedValue({ tokenHash: 'h', expiresAt: new Date(Date.now() + 60_000), user } as never);
    const { req, next } = await call(requireAuth, withToken('valid'));
    expect(next).toHaveBeenCalled();
    expect(req.authUser).toMatchObject({ id: 'user-1', profileType: 'CLIMBER' });
    expect(req.authUser).not.toHaveProperty('createdAt');
    expect(req.authTokenHash).toBe('h');
  });
});

describe('requireRole', () => {
  const asRole = (profileType: string | null) => ({ authUser: { ...user, profileType } }) as Partial<Request>;

  it('пускает нужную роль', async () => {
    const { next } = await call(requireRole('TRAINER'), asRole('TRAINER'));
    expect(next).toHaveBeenCalled();
  });

  it('не пускает другую роль и пользователя без роли', async () => {
    for (const role of ['CLIMBER', null]) {
      const { res, next } = await call(requireRole('TRAINER'), asRole(role));
      expect(res.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    }
  });
});
