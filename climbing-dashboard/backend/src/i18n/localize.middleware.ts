import type { NextFunction, Request, Response } from 'express';
import { requestLanguage } from './language.js';
import { translateMessage } from './messages.js';

/** Переводит поле message в JSON-ответах (ошибки) на язык из Accept-Language. */
export function localizeResponses(req: Request, res: Response, next: NextFunction) {
  const language = requestLanguage(req);
  if (language === 'ru') return next();

  const json = res.json.bind(res);
  res.json = (body?: unknown) => {
    if (body && typeof body === 'object' && !Array.isArray(body) && typeof (body as { message?: unknown }).message === 'string') {
      const { message } = body as { message: string };
      return json({ ...body, message: translateMessage(message, language) });
    }
    return json(body);
  };
  return next();
}
