import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api/api';
import { useAuth } from '../features/auth/useAuth';

/** Одно «открытие приложения» на вкладку: мини-приложение Telegram при каждом запуске начинает с чистого sessionStorage. */
const VISIT_KEY = 'crux-visit-recorded';

const platform = () => (window.Telegram?.WebApp?.initData ? 'telegram' : 'web');

const send = (event: { type: 'APP_OPEN' | 'PAGE_VIEW'; path?: string }) => {
  // Аналитика не должна мешать работе: ошибки молча пропускаем.
  api.post('/analytics/events', { ...event, platform: platform() }).catch(() => undefined);
};

/** Пишет внутреннюю аналитику: открытия приложения и просмотры экранов. Видна только администратору в настройках. */
export const AnalyticsTracker = () => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (!user || sessionStorage.getItem(VISIT_KEY)) return;
    sessionStorage.setItem(VISIT_KEY, '1');
    send({ type: 'APP_OPEN' });
  }, [user]);

  useEffect(() => {
    if (!user || !user.profileType || lastPath.current === pathname) return;
    lastPath.current = pathname;
    send({ type: 'PAGE_VIEW', path: pathname });
  }, [user, pathname]);

  return null;
};
