import type { Request } from 'express';

export const LANGUAGES = ['ru', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);

/** Русский показываем тем, у кого русский или близкий к нему язык; остальным — английский. */
const RUSSIAN_SPEAKING = new Set(['ru', 'uk', 'be', 'kk']);

/** Язык из кода вроде "ru", "en-US", "uk". Пусто или неизвестно — null. */
export function languageFromCode(code: string | null | undefined): Language | null {
  const base = code?.trim().toLowerCase().split(/[-_]/)[0];
  if (!base) return null;
  return RUSSIAN_SPEAKING.has(base) ? 'ru' : 'en';
}

/**
 * Язык запроса: фронтенд всегда шлёт выбранный язык в Accept-Language.
 * Берём первый язык из заголовка; без заголовка — русский, как было до локализации.
 */
export function requestLanguage(req: Pick<Request, 'header'>): Language {
  const first = req.header('accept-language')?.split(',')[0]?.split(';')[0];
  return languageFromCode(first) ?? 'ru';
}
