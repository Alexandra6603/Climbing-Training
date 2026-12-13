import { createContext } from 'react';
import type { Language } from '../../i18n/language';

export type User = {
  id: string;
  username: string | null;
  firstName: string;
  lastName: string | null;
  photoUrl: string | null;
  profileType: 'CLIMBER' | 'TRAINER' | null;
  /** null — язык ещё не выбран, интерфейс определяет его сам. */
  language: Language | null;
  isAdmin: boolean;
};

/** Как вошли в текущую сессию: от этого зависит, есть ли смысл в «Выйти». */
export type AuthMethod = 'telegram' | 'password' | 'dev';

export type AuthContextType = {
  user: User | null;
  authMethod: AuthMethod | null;
  isLoading: boolean;
  loginWithTelegram: (initData: string) => Promise<User>;
  linkTelegram: (initData: string, code: string) => Promise<User>;
  loginWithPassword: (email: string, password: string) => Promise<User>;
  resetPassword: (token: string, password: string) => Promise<User>;
  registerWithPassword: (input: { email: string; password: string; firstName: string }) => Promise<User>;
  loginAsLocalDev: () => Promise<User>;
  chooseProfileType: (profileType: 'CLIMBER' | 'TRAINER') => Promise<User>;
  saveLanguage: (language: Language) => Promise<User>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
