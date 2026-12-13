import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { I18nContext } from './i18n-context';
import { dictionaries } from './dictionaries';
import { LANGUAGE_STORAGE_KEY, LOCALES, detectLanguage, setCurrentLanguage, type Language } from './language';

const apply = (language: Language) => {
  setCurrentLanguage(language);
  document.documentElement.lang = language;
  document.title = dictionaries[language].common.documentTitle;
};

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const initial = detectLanguage();
    apply(initial);
    return initial;
  });

  const setLanguage = useCallback((next: Language) => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    apply(next);
    setLanguageState(next);
  }, []);

  const value = useMemo(
    () => ({ language, t: dictionaries[language], locale: LOCALES[language], setLanguage }),
    [language, setLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};
