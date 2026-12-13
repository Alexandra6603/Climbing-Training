import type { MailMessage } from './mailer.js';

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

function layout(title: string, intro: string, buttonText: string, link: string, outro: string) {
  const safeLink = escapeHtml(link);
  return `<!doctype html>
<html lang="ru"><body style="margin:0;padding:24px;background:#f4f4ef;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1c1e19">
  <table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:8px;padding:32px">
    <tr><td>
      <p style="margin:0 0 24px;font-weight:700;font-size:18px">crux<span style="color:#8fbf2f">.</span></p>
      <h1 style="margin:0 0 12px;font-size:22px">${escapeHtml(title)}</h1>
      <p style="margin:0 0 24px;line-height:1.6;color:#4a4c45">${intro}</p>
      <p style="margin:0 0 24px"><a href="${safeLink}" style="display:inline-block;padding:14px 22px;border-radius:4px;background:#c4f25a;color:#14160f;font-weight:700;text-decoration:none">${escapeHtml(buttonText)}</a></p>
      <p style="margin:0 0 8px;font-size:12px;color:#7c7f75">Если кнопка не работает, открой ссылку:</p>
      <p style="margin:0 0 24px;font-size:12px;word-break:break-all"><a href="${safeLink}" style="color:#4a4c45">${safeLink}</a></p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#7c7f75">${outro}</p>
    </td></tr>
  </table>
</body></html>`;
}

export function verifyEmailMessage(to: string, firstName: string, link: string): MailMessage {
  const intro = `Привет, ${escapeHtml(firstName)}! Подтверди, что это твоя почта, — так ты сможешь восстановить доступ, если забудешь пароль.`;
  const outro = 'Ссылка действует 24 часа. Если ты не регистрировался в Crux, просто проигнорируй письмо.';
  return {
    to,
    subject: 'Подтверди почту в Crux',
    html: layout('Подтверди почту', intro, 'Подтвердить почту', link, outro),
    text: `Привет, ${firstName}! Подтверди почту в Crux: ${link}\n\nСсылка действует 24 часа. Если ты не регистрировался, проигнорируй письмо.`,
  };
}

export function resetPasswordMessage(to: string, link: string): MailMessage {
  const intro = 'Кто-то (надеемся, ты) запросил сброс пароля для аккаунта Crux.';
  const outro = 'Ссылка действует 1 час и сработает один раз. Если ты не запрашивал сброс, ничего не делай — пароль останется прежним.';
  return {
    to,
    subject: 'Сброс пароля в Crux',
    html: layout('Сброс пароля', intro, 'Задать новый пароль', link, outro),
    text: `Сброс пароля в Crux: ${link}\n\nСсылка действует 1 час. Если ты не запрашивал сброс, ничего не делай.`,
  };
}
