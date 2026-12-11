/** Адрес бота. В .env задаётся VITE_TELEGRAM_BOT_URL; по умолчанию — боевой бот Crux. */
export const telegramBotUrl = ((import.meta.env.VITE_TELEGRAM_BOT_URL as string | undefined) || "https://t.me/crux_climb_bot")
  .replace(/\/$/, "");

/**
 * Ссылка-приглашение всегда ведёт в Telegram: авторизация есть только в мини-приложении.
 * Код приходит в start_param; чтобы ?startapp= открывал приложение, у бота в BotFather
 * должно быть настроено Main Mini App.
 */
export const inviteLink = (code: string) => `${telegramBotUrl}?startapp=join_${code}`;

/** Код приглашения из пути /join/<код>, если пользователь пришёл по такой ссылке. */
export const inviteCodeFromPath = (path: string | null) => path?.match(/^\/join\/([A-Za-z0-9_-]+)$/)?.[1] ?? null;
