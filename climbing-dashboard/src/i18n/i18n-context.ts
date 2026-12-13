import { createContext } from 'react';
import type { Language } from './language';
import type { Dict } from './ru';

export type I18nContextType = {
  language: Language;
  /** Тексты интерфейса на текущем языке. */
  t: Dict;
  /** Локаль для Intl: 'ru-RU' или 'en-GB'. */
  locale: string;
  setLanguage: (language: Language) => void;
};

export const I18nContext = createContext<I18nContextType | undefined>(undefined);
