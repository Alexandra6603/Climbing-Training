import { useEffect } from 'react';
import { useAuth } from '../features/auth/useAuth';
import { useI18n } from '../i18n/useI18n';

/** Язык из профиля важнее определённого автоматически: так он совпадает в Telegram и в браузере. */
export const LanguageSync = () => {
  const { user } = useAuth();
  const { language, setLanguage } = useI18n();
  const saved = user?.language;

  useEffect(() => {
    if (saved && saved !== language) setLanguage(saved);
    // Только при входе или смене языка в профиле: ручной выбор до сохранения не перебиваем.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  return null;
};
