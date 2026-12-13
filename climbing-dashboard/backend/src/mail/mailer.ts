/**
 * Отправка писем через Resend (HTTP API, без SDK — один POST-запрос).
 *
 * Переменные окружения:
 *   RESEND_API_KEY — ключ из панели Resend;
 *   EMAIL_FROM     — отправитель на подтверждённом в Resend домене, например "Crux <noreply@example.com>".
 * Без ключа вне production письмо не уходит, а печатается в консоль — удобно для локальной разработки.
 */
export type MailMessage = { to: string; subject: string; html: string; text: string };

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

export async function sendMail(message: MailMessage) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Email is not configured: set RESEND_API_KEY and EMAIL_FROM');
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
export function appUrl() {
  const explicit = process.env.APP_URL?.trim();
  const fromCors = (process.env.FRONTEND_URL ?? '').split(',').map((url) => url.trim()).find(Boolean);
  return (explicit || fromCors || 'http://localhost:5173').replace(/\/+$/, '');
}
