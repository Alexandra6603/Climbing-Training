import { describe, expect, it } from 'vitest';
import { mailConfigProblems } from './mailer.js';

const good = {
  RESEND_API_KEY: 're_123',
  EMAIL_FROM: 'Crux <noreply@crux-climb.ru>',
  APP_URL: 'https://crux-climb.ru',
};

describe('mailConfigProblems', () => {
  it('всё задано — проблем нет', () => {
    expect(mailConfigProblems(good, true)).toEqual([]);
  });

  it('ловит пустые ключи и заглушку example.com', () => {
    expect(mailConfigProblems({}, true).join(' ')).toMatch(/RESEND_API_KEY.*EMAIL_FROM.*APP_URL/);
    expect(mailConfigProblems({ ...good, EMAIL_FROM: 'Crux <noreply@example.com>' }, true).join(' ')).toMatch(/заглушк/);
  });

  it('в production не пускает ссылки на localhost', () => {
    const problems = mailConfigProblems({ ...good, APP_URL: '', FRONTEND_URL: 'http://localhost:5173' }, true);
    expect(problems.join(' ')).toMatch(/localhost/);
    // Локально localhost — норма.
    expect(mailConfigProblems({ ...good, APP_URL: '' }, false)).toEqual([]);
  });
});
