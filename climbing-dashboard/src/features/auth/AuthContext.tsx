import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api } from '../../api/api';
import { AuthContext, type AuthMethod, type User } from './auth-context';
import { peekTelegramLinkCode } from '../../app/pendingPath';
import type { Language } from '../../i18n/language';

const SESSION_KEY = 'crux-session';
const METHOD_KEY = 'crux-auth-method';
/** Под какой ролью входить локально: localStorage переживает перезапуск вкладки. */
export const DEV_ROLE_KEY = 'crux-dev-role';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authMethod, setAuthMethod] = useState<AuthMethod | null>(() => sessionStorage.getItem(METHOD_KEY) as AuthMethod | null);

  useEffect(() => {
    const token = sessionStorage.getItem(SESSION_KEY);
    // Открыли мини-приложение по ссылке «Подключить Telegram»: старую сессию не поднимаем,
    // LoginPage войдёт в аккаунт, к которому привязывается Telegram.
    const linkingTelegram = Boolean(peekTelegramLinkCode() && window.Telegram?.WebApp?.initData);
    if (!token || linkingTelegram) {
      setIsLoading(false);
      return;
    }

    api.get<{ user: User }>('/auth/me')
      .then(({ data }) => setUser(data.user))
      .catch(() => {
        sessionStorage.removeItem(SESSION_KEY);
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const startSession = useCallback((data: { token: string; user: User }, method: AuthMethod) => {
    sessionStorage.setItem(SESSION_KEY, data.token);
    sessionStorage.setItem(METHOD_KEY, method);
    setAuthMethod(method);
    setUser(data.user);
    return data.user;
  }, []);

  const loginWithTelegram = useCallback(async (initData: string) => {
    const { data } = await api.post<{ token: string; user: User }>('/auth/telegram', { initData });
    return startSession(data, 'telegram');
  }, [startSession]);

  const linkTelegram = useCallback(async (initData: string, code: string) => {
    const { data } = await api.post<{ token: string; user: User }>('/auth/telegram/link', { initData, code });
    return startSession(data, 'telegram');
  }, [startSession]);

  const loginWithPassword = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
    return startSession(data, 'password');
  }, [startSession]);

  const registerWithPassword = useCallback(async (input: { email: string; password: string; firstName: string }) => {
    const { data } = await api.post<{ token: string; user: User }>('/auth/register', input);
    return startSession(data, 'password');
  }, [startSession]);

  const resetPassword = useCallback(async (token: string, password: string) => {
    const { data } = await api.post<{ token: string; user: User }>('/auth/password/reset', { token, password });
    return startSession(data, 'password');
  }, [startSession]);

  const loginAsLocalDev = useCallback(async () => {
    const role = localStorage.getItem(DEV_ROLE_KEY) === 'TRAINER' ? 'TRAINER' : 'CLIMBER';
    const { data } = await api.post<{ token: string; user: User }>('/auth/dev', { role });
    return startSession(data, 'dev');
  }, [startSession]);

  const chooseProfileType = useCallback(async (profileType: 'CLIMBER' | 'TRAINER') => {
    const { data } = await api.put<{ user: User }>('/auth/profile-type', { profileType });
    setUser(data.user);
    return data.user;
  }, []);

  const saveLanguage = useCallback(async (language: Language) => {
    const { data } = await api.put<{ user: User }>('/auth/language', { language });
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => undefined);
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(METHOD_KEY);
    setAuthMethod(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, authMethod, isLoading, loginWithTelegram, linkTelegram, loginWithPassword, registerWithPassword, resetPassword, loginAsLocalDev, chooseProfileType, saveLanguage, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
