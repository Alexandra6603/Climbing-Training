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

const LINK_KEY = "crux-telegram-link-code";

/** Код «Подключить Telegram» из профиля, ожидающий привязки в мини-приложении. */
export const peekTelegramLinkCode = () => sessionStorage.getItem(LINK_KEY);
export const clearTelegramLinkCode = () => sessionStorage.removeItem(LINK_KEY);

/**
 * Telegram передаёт ?startapp=<параметр> в start_param. Обрабатываем один раз за сессию:
 * join_<код> — приглашение в группу, link_<код> — привязка Telegram к аккаунту из профиля.
 */
export const captureTelegramStartParam = () => {
  const startParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param;
  if (!startParam || sessionStorage.getItem(HANDLED_KEY) === startParam) return;
  if (startParam.startsWith("join_")) {
    sessionStorage.setItem(HANDLED_KEY, startParam);
    rememberPendingPath(`/join/${startParam.slice("join_".length)}`);
  } else if (startParam.startsWith("link_")) {
    sessionStorage.setItem(HANDLED_KEY, startParam);
    sessionStorage.setItem(LINK_KEY, startParam.slice("link_".length));
  }
};
