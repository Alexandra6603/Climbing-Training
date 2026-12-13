import { en } from './en';
import { getLanguage, type Language } from './language';
import { ru, type Dict } from './ru';

export const dictionaries: Record<Language, Dict> = { ru, en };

/** Тексты для кода вне компонентов (форматирование). В компонентах — useT(). */
export const getT = (): Dict => dictionaries[getLanguage()];
