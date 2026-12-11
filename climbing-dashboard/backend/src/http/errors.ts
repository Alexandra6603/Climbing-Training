import type { NextFunction, Request, Response } from 'express';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const notFound = (message = 'Не найдено.') => new HttpError(404, message);
export const forbidden = (message = 'Недостаточно прав.') => new HttpError(403, message);
export const badRequest = (message: string) => new HttpError(400, message);
export const conflict = (message: string) => new HttpError(409, message);

export function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) return res.status(error.status).json({ message: error.message });
  if (error instanceof SyntaxError) return res.status(400).json({ message: 'Некорректный JSON.' });
  console.error(error);
  return res.status(500).json({ message: 'Внутренняя ошибка сервера.' });
}
