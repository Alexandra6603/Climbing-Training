/** Адрес бота. В .env задаётся VITE_TELEGRAM_BOT_URL; по умолчанию — боевой бот Crux. */
export const telegramBotUrl = ((import.meta.env.VITE_TELEGRAM_BOT_URL as string | undefined) || "https://t.me/crux_climb_bot")
  .replace(/\/$/, "");

/** Адрес сайта. В .env — VITE_APP_URL; по умолчанию — текущий (в мини-приложении это тот же сайт). */
const appUrl = () => ((import.meta.env.VITE_APP_URL as string | undefined) || window.location.origin).replace(/\/$/, "");

/**
 * Универсальная ссылка-приглашение: открывается в любом браузере. Если человек не вошёл —
 * на странице входа он выбирает Telegram или почту, а после входа попадает в приглашение.
 */
export const inviteLink = (code: string) => `${appUrl()}/join/${code}`;

/**
 * Ссылка-приглашение сразу в мини-приложение: для отправки в Telegram, там вход в один тап.
 * Код приходит в start_param; чтобы ?startapp= открывал приложение, у бота в BotFather
 * должно быть настроено Main Mini App.
 */
export const telegramInviteLink = (code: string) => `${telegramBotUrl}?startapp=join_${code}`;

/** Ссылка «Подключить Telegram»: мини-приложение привяжет этот Telegram к аккаунту из профиля. */
export const telegramLinkUrl = (code: string) => `${telegramBotUrl}?startapp=link_${code}`;

/** Код приглашения из пути /join/<код>, если пользователь пришёл по такой ссылке. */
export const inviteCodeFromPath = (path: string | null) => path?.match(/^\/join\/([A-Za-z0-9_-]+)$/)?.[1] ?? null;
