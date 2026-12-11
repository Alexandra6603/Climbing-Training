// Куда вернуть пользователя после входа и выбора роли. Пока это только ссылки-приглашения:
// так нельзя случайно зациклить редирект на несуществующий маршрут.
const KEY = "crux-pending-path";
const HANDLED_KEY = "crux-start-param-handled";

const isAllowed = (path: string) => /^\/join\/[A-Za-z0-9_-]+$/.test(path);

export const rememberPendingPath = (path: string) => {
  if (isAllowed(path)) sessionStorage.setItem(KEY, path);
};

export const peekPendingPath = () => sessionStorage.getItem(KEY);

export const clearPendingPath = () => sessionStorage.removeItem(KEY);

/** Telegram передаёт ?startapp=join_<код> в start_param. Обрабатываем один раз за сессию. */
export const captureTelegramStartParam = () => {
  const startParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param;
  if (!startParam?.startsWith("join_") || sessionStorage.getItem(HANDLED_KEY) === startParam) return;
  sessionStorage.setItem(HANDLED_KEY, startParam);
  rememberPendingPath(`/join/${startParam.slice("join_".length)}`);
};
