export const LANGUAGES = ['ru', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_STORAGE_KEY = 'crux-language';

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);

/** Русский — для русского и близких языков, остальным — английский. */
const RUSSIAN_SPEAKING = new Set(['ru', 'uk', 'be', 'kk']);

export function languageFromCode(code: string | null | undefined): Language | null {
  const base = code?.trim().toLowerCase().split(/[-_]/)[0];
  if (!base) return null;
  return RUSSIAN_SPEAKING.has(base) ? 'ru' : 'en';
}

/** Язык при запуске: последний выбранный, иначе язык Telegram, иначе браузера. */
export function detectLanguage(): Language {
  const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (isLanguage(stored)) return stored;
  return languageFromCode(window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code)
    ?? languageFromCode(navigator.language)
    ?? 'en';
}

/** Локаль для Intl: даты, числа, сравнение строк. */
export const LOCALES: Record<Language, string> = { ru: 'ru-RU', en: 'en-GB' };

let current: Language = 'ru';

/**
 * Текущий язык для кода вне React (форматирование дат, заголовок Accept-Language).
 * Его выставляет I18nProvider; при смене языка страницы перемонтируются.
 */
export const getLanguage = () => current;
export const setCurrentLanguage = (language: Language) => { current = language; };
export const getLocale = () => LOCALES[current];
