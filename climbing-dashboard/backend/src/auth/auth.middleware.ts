import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../db/prisma.js';
import { hashSessionToken, publicUser } from './session.js';

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const match = req.header('authorization')?.match(/^Bearer\s+(.+)$/i);
  if (!match) return res.status(401).json({ message: 'Нужно войти в аккаунт.' });

  const session = await prisma.authSession.findUnique({
    where: { tokenHash: hashSessionToken(match[1]) },
    include: { user: true },
  });

  if (!session || session.expiresAt <= new Date()) {
    if (session) await prisma.authSession.delete({ where: { tokenHash: session.tokenHash } });
    return res.status(401).json({ message: 'Сессия истекла. Войди заново.' });
  }

  req.authUser = publicUser(session.user);
  req.authTokenHash = session.tokenHash;
  return next();
}

export type ProfileType = 'CLIMBER' | 'TRAINER';

/** Пускает дальше только пользователей с одной из указанных ролей. Ставится после requireAuth. */
export const requireRole = (...roles: ProfileType[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    const role = req.authUser?.profileType;
    if (!role || !roles.includes(role as ProfileType)) {
      return res.status(403).json({ message: 'Это действие недоступно для вашей роли.' });
    }
    return next();
  };
