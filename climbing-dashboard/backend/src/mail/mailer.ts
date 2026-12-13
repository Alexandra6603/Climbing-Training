/**
 * Отправка писем через Resend (HTTP API, без SDK — один POST-запрос).
 *
 * Переменные окружения:
 *   RESEND_API_KEY — ключ из панели Resend (resend.com → API Keys);
 *   EMAIL_FROM     — отправитель на подтверждённом в Resend домене, например "Crux <noreply@crux-climb.ru>";
 *   APP_URL        — адрес фронтенда для ссылок в письмах (https://…). По умолчанию — первый из FRONTEND_URL.
 * Без ключа вне production письмо не уходит, а печатается в консоль — удобно для локальной разработки.
 */
export type MailMessage = { to: string; subject: string; html: string; text: string };

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
/** Адреса-заглушки из примеров: Resend с них не отправит. */
const PLACEHOLDER_DOMAINS = ['example.com', 'example.org', 'your-domain', 'localhost'];

const isProduction = () => process.env.NODE_ENV === 'production';

/** Почта из EMAIL_FROM: "Crux <noreply@domain>" → noreply@domain. */
const fromAddress = (from: string) => (from.match(/<([^>]+)>/)?.[1] ?? from).trim().toLowerCase();

/**
 * Что не так с настройками почты. Пустой список — можно отправлять.
 * Проверки адреса ссылок (APP_URL) строгие только в production: локально ссылки на localhost — норма.
 */
export function mailConfigProblems(env: NodeJS.ProcessEnv = process.env, production = env.NODE_ENV === 'production') {
  const problems: string[] = [];
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();

  if (!apiKey) problems.push('Не задан RESEND_API_KEY.');
  else if (!apiKey.startsWith('re_')) problems.push('RESEND_API_KEY не похож на ключ Resend (должен начинаться с re_).');

  if (!from) {
    problems.push('Не задан EMAIL_FROM.');
  } else {
    const address = fromAddress(from);
    const domain = address.split('@')[1] ?? '';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
      problems.push(`EMAIL_FROM «${from}» — не адрес почты. Формат: Crux <noreply@твой-домен>.`);
    } else if (PLACEHOLDER_DOMAINS.some((placeholder) => domain.includes(placeholder))) {
      problems.push(`EMAIL_FROM на домене-заглушке ${domain}: нужен домен, подтверждённый в Resend.`);
    }
  }

  if (production) {
    const url = appUrl(env);
    if (!env.APP_URL?.trim()) problems.push(`Не задан APP_URL — ссылки в письмах ведут на ${url}.`);
    if (/localhost|127\.0\.0\.1/.test(url)) problems.push(`Ссылки в письмах ведут на ${url} — укажи боевой адрес в APP_URL.`);
    else if (!url.startsWith('https://')) problems.push(`APP_URL ${url} без https://.`);
  }
  return problems;
}

/** Состояние почты для экрана администратора. Секреты не отдаём. */
export function mailStatus() {
  const problems = mailConfigProblems();
  return {
    configured: problems.length === 0,
    problems,
    from: process.env.EMAIL_FROM?.trim() || null,
    appUrl: appUrl(),
    production: isProduction(),
  };
}

/** Вызывается при старте сервера: громко пишет в лог, если в production почта не заработает. */
export function warnIfMailMisconfigured() {
  if (!isProduction()) return;
  const problems = mailConfigProblems();
  if (problems.length === 0) return;
  console.error(`[mail] Почта не настроена — регистрация и сброс пароля по почте не будут работать:\n  - ${problems.join('\n  - ')}`);
}

export async function sendMail(message: MailMessage) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    if (isProduction()) {
      throw new Error(`Email is not configured: ${mailConfigProblems().join(' ')}`);
    }
    console.info(`\n[mail] → ${message.to}\n[mail] ${message.subject}\n${message.text}\n`);
    return;
  }

  const response = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [message.to], subject: message.subject, html: message.html, text: message.text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Resend responded ${response.status}: ${(await response.text()).slice(0, 500)}`);
  }
}

/** Базовый адрес фронтенда для ссылок в письмах. */
export function appUrl(env: NodeJS.ProcessEnv = process.env) {
  const explicit = env.APP_URL?.trim();
  const fromCors = (env.FRONTEND_URL ?? '').split(',').map((url) => url.trim()).find(Boolean);
  return (explicit || fromCors || 'http://localhost:5173').replace(/\/+$/, '');
}
