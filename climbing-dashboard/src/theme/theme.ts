import { useSyncExternalStore } from 'react';

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'crux-theme';

/** Фон страницы в каждой теме — им же красим шапку и фон Telegram, и meta theme-color. */
const BACKGROUND: Record<Theme, string> = { dark: '#11120f', light: '#f3f2ec' };

const isPreference = (value: unknown): value is ThemePreference =>
  typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);

/** По умолчанию — тёмная: светлую и «как в системе» включают вручную в настройках. */
export const DEFAULT_PREFERENCE: ThemePreference = 'dark';

export const getPreference = (): ThemePreference => {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isPreference(stored) ? stored : DEFAULT_PREFERENCE;
  } catch {
    return DEFAULT_PREFERENCE;
  }
};

/** «Как в системе»: в Telegram — тема Telegram, в браузере — тема ОС. */
const systemTheme = (): Theme => {
  const telegram = window.Telegram?.WebApp;
  if (telegram?.initData && telegram.colorScheme) return telegram.colorScheme;
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
};

export const resolveTheme = (preference: ThemePreference): Theme =>
  preference === 'system' ? systemTheme() : preference;

let preference: ThemePreference = getPreference();
const listeners = new Set<() => void>();

const paintTelegram = (theme: Theme) => {
  const webApp = window.Telegram?.WebApp;
  if (!webApp?.initData) return;
  const supports = (version: string) => webApp.isVersionAtLeast?.(version) ?? false;
  const color = BACKGROUND[theme];
  if (supports('6.1')) {
    webApp.setBackgroundColor?.(color);
    webApp.setHeaderColor?.(color);
  }
  if (supports('7.10')) webApp.setBottomBarColor?.(color);
};

const apply = () => {
  const theme = resolveTheme(preference);
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BACKGROUND[theme]);
  paintTelegram(theme);
};

const notify = () => {
  apply();
  listeners.forEach((listener) => listener());
};

/** Вызывается один раз при запуске: ставит тему и следит за сменой темы системы/Telegram. */
export const setupTheme = () => {
  apply();
  window.matchMedia?.('(prefers-color-scheme: light)').addEventListener?.('change', () => {
    if (preference === 'system') notify();
  });
  window.Telegram?.WebApp?.onEvent?.('themeChanged', () => {
    if (preference === 'system') notify();
  });
};

export const setThemePreference = (next: ThemePreference) => {
  preference = next;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Приватный режим: тема просто не запомнится.
  }
  notify();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useThemePreference = () => useSyncExternalStore(subscribe, () => preference);
