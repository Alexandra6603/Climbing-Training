import { describe, expect, it } from 'vitest';
import { hashPassword, needsRehash, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('хеш не содержит пароль и проверяется', async () => {
    const hash = await hashPassword('correct horse battery');
    expect(hash).toMatch(/^scrypt\$32768\$8\$3\$[\w-]+\$[\w-]+$/);
    expect(hash).not.toContain('correct horse');
    expect(await verifyPassword('correct horse battery', hash)).toBe(true);
    expect(await verifyPassword('correct horse batterY', hash)).toBe(false);
  });

  it('одинаковые пароли дают разные хеши (соль)', async () => {
    expect(await hashPassword('same-password')).not.toBe(await hashPassword('same-password'));
  });

  it('Unicode-нормализация: составная и готовая «й» — один пароль', async () => {
    const hash = await hashPassword('парольй');
    expect(await verifyPassword('парольй', hash)).toBe(true);
  });

  it('битый хеш не проверяется и требует перехеширования', async () => {
    expect(await verifyPassword('x', 'garbage')).toBe(false);
    expect(await verifyPassword('x', 'scrypt$abc$8$3$c2FsdA$a2V5')).toBe(false);
    expect(needsRehash('garbage')).toBe(true);
  });

  it('хеш со старыми параметрами проверяется, но помечается на перехеширование', async () => {
    const current = await hashPassword('pw-12345');
    const [, , , , salt] = current.split('$');
    const { scryptSync } = await import('node:crypto');
    const legacyKey = scryptSync('pw-12345', Buffer.from(salt, 'base64url'), 64, { N: 2 ** 14, r: 8, p: 1 });
    const legacy = ['scrypt', 2 ** 14, 8, 1, salt, legacyKey.toString('base64url')].join('$');
    expect(await verifyPassword('pw-12345', legacy)).toBe(true);
    expect(needsRehash(legacy)).toBe(true);
    expect(needsRehash(current)).toBe(false);
  });
});
