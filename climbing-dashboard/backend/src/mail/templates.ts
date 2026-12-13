import type { MailMessage } from './mailer.js';
import type { Language } from '../i18n/language.js';

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

const copy = {
  ru: {
    fallbackLink: 'Если кнопка не работает, открой ссылку:',
    verify: {
      subject: 'Подтверди почту в Crux',
      title: 'Подтверди почту',
      intro: (name: string) => `Привет, ${name}! Подтверди, что это твоя почта, — так ты сможешь восстановить доступ, если забудешь пароль.`,
      button: 'Подтвердить почту',
      outro: 'Ссылка действует 24 часа. Если ты не регистрировался в Crux, просто проигнорируй письмо.',
      text: (name: string, link: string) => `Привет, ${name}! Подтверди почту в Crux: ${link}\n\nСсылка действует 24 часа. Если ты не регистрировался, проигнорируй письмо.`,
    },
    reset: {
      subject: 'Сброс пароля в Crux',
      title: 'Сброс пароля',
      intro: 'Кто-то (надеемся, ты) запросил сброс пароля для аккаунта Crux.',
      button: 'Задать новый пароль',
      outro: 'Ссылка действует 1 час и сработает один раз. Если ты не запрашивал сброс, ничего не делай — пароль останется прежним.',
      text: (link: string) => `Сброс пароля в Crux: ${link}\n\nСсылка действует 1 час. Если ты не запрашивал сброс, ничего не делай.`,
    },
  },
  en: {
    fallbackLink: 'If the button doesn’t work, open this link:',
    verify: {
      subject: 'Confirm your email for Crux',
      title: 'Confirm your email',
      intro: (name: string) => `Hi, ${name}! Confirm that this is your email so you can recover access if you forget your password.`,
      button: 'Confirm email',
      outro: 'The link is valid for 24 hours. If you didn’t sign up for Crux, just ignore this email.',
      text: (name: string, link: string) => `Hi, ${name}! Confirm your email for Crux: ${link}\n\nThe link is valid for 24 hours. If you didn’t sign up, ignore this email.`,
    },
    reset: {
      subject: 'Reset your Crux password',
      title: 'Password reset',
      intro: 'Someone (hopefully you) requested a password reset for your Crux account.',
      button: 'Set a new password',
      outro: 'The link is valid for 1 hour and works once. If you didn’t request a reset, do nothing — your password stays the same.',
      text: (link: string) => `Reset your Crux password: ${link}\n\nThe link is valid for 1 hour. If you didn’t request a reset, do nothing.`,
    },
  },
} satisfies Record<Language, unknown>;

function layout(language: Language, title: string, intro: string, buttonText: string, link: string, outro: string) {
  const safeLink = escapeHtml(link);
  return `<!doctype html>
<html lang="${language}"><body style="margin:0;padding:24px;background:#f4f4ef;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1c1e19">
  <table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:8px;padding:32px">
    <tr><td>
      <p style="margin:0 0 24px;font-weight:700;font-size:18px">crux<span style="color:#8fbf2f">.</span></p>
      <h1 style="margin:0 0 12px;font-size:22px">${escapeHtml(title)}</h1>
      <p style="margin:0 0 24px;line-height:1.6;color:#4a4c45">${intro}</p>
      <p style="margin:0 0 24px"><a href="${safeLink}" style="display:inline-block;padding:14px 22px;border-radius:4px;background:#c4f25a;color:#14160f;font-weight:700;text-decoration:none">${escapeHtml(buttonText)}</a></p>
      <p style="margin:0 0 8px;font-size:12px;color:#7c7f75">${escapeHtml(copy[language].fallbackLink)}</p>
      <p style="margin:0 0 24px;font-size:12px;word-break:break-all"><a href="${safeLink}" style="color:#4a4c45">${safeLink}</a></p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#7c7f75">${outro}</p>
    </td></tr>
  </table>
</body></html>`;
}

export function verifyEmailMessage(to: string, firstName: string, link: string, language: Language = 'ru'): MailMessage {
  const t = copy[language].verify;
  return {
    to,
    subject: t.subject,
    html: layout(language, t.title, t.intro(escapeHtml(firstName)), t.button, link, escapeHtml(t.outro)),
    text: t.text(firstName, link),
  };
}

export function resetPasswordMessage(to: string, link: string, language: Language = 'ru'): MailMessage {
  const t = copy[language].reset;
  return {
    to,
    subject: t.subject,
    html: layout(language, t.title, escapeHtml(t.intro), t.button, link, escapeHtml(t.outro)),
    text: t.text(link),
  };
}
