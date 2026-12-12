import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validateTelegramInitData } from './telegram.js';

const BOT_TOKEN = '123456:test-bot-token';
const NOW = new Date('2026-12-11T12:00:00Z');
const nowSeconds = Math.floor(NOW.getTime() / 1000);

const user = { id: 42, first_name: 'Алекс', username: 'climber' };

/** Подписывает initData так же, как Telegram: HMAC от отсортированных полей ключом из токена бота. */
function signInitData(fields: Record<string, string>, token = BOT_TOKEN) {
  const dataCheckString = Object.entries(fields)
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join('\n');
  const secretKey = createHmac('sha256', 'WebAppData').update(token).digest();
  const hash = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  return new URLSearchParams({ ...fields, hash }).toString();
}

const validFields = (overrides: Record<string, string> = {}) => ({
  auth_date: String(nowSeconds - 60),
  query_id: 'AAE',
  user: JSON.stringify(user),
  ...overrides,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('validateTelegramInitData', () => {
  it('принимает корректно подписанные данные и возвращает пользователя', () => {
    expect(validateTelegramInitData(signInitData(validFields()), BOT_TOKEN)).toEqual(user);
  });

  it('отклоняет данные, подписанные другим ботом', () => {
    const initData = signInitData(validFields(), '999:other-bot');
    expect(() => validateTelegramInitData(initData, BOT_TOKEN)).toThrow('Invalid Telegram signature');
  });

  it('отклоняет подменённого пользователя при старой подписи', () => {
    const params = new URLSearchParams(signInitData(validFields()));
    params.set('user', JSON.stringify({ ...user, id: 1 }));
    expect(() => validateTelegramInitData(params.toString(), BOT_TOKEN)).toThrow('Invalid Telegram signature');
  });

  it('отклоняет дублирующиеся поля', () => {
    const initData = `${signInitData(validFields())}&user=${encodeURIComponent(JSON.stringify({ ...user, id: 1 }))}`;
    expect(() => validateTelegramInitData(initData, BOT_TOKEN)).toThrow('Duplicate');
  });

  it('отклоняет данные без hash, с кривым hash или без user', () => {
    const withoutHash = new URLSearchParams(validFields()).toString();
    expect(() => validateTelegramInitData(withoutHash, BOT_TOKEN)).toThrow('Invalid Telegram initData');

    const badHash = new URLSearchParams({ ...validFields(), hash: 'not-hex' }).toString();
    expect(() => validateTelegramInitData(badHash, BOT_TOKEN)).toThrow('Invalid Telegram initData');

    const noUser: Record<string, string> = validFields();
    delete noUser.user;
    expect(() => validateTelegramInitData(signInitData(noUser), BOT_TOKEN)).toThrow('Invalid Telegram initData');
  });

  it('отклоняет устаревшие данные (по умолчанию старше суток)', () => {
    const initData = signInitData(validFields({ auth_date: String(nowSeconds - 86401) }));
    expect(() => validateTelegramInitData(initData, BOT_TOKEN)).toThrow('expired');
  });

  it('отклоняет данные «из будущего»', () => {
    const initData = signInitData(validFields({ auth_date: String(nowSeconds + 120) }));
    expect(() => validateTelegramInitData(initData, BOT_TOKEN)).toThrow('expired');
  });

  it('учитывает TELEGRAM_INIT_DATA_MAX_AGE_SECONDS', () => {
    vi.stubEnv('TELEGRAM_INIT_DATA_MAX_AGE_SECONDS', '30');
    expect(() => validateTelegramInitData(signInitData(validFields()), BOT_TOKEN)).toThrow('expired');
  });

  it('игнорирует некорректное значение TELEGRAM_INIT_DATA_MAX_AGE_SECONDS', () => {
    vi.stubEnv('TELEGRAM_INIT_DATA_MAX_AGE_SECONDS', 'abc');
    expect(validateTelegramInitData(signInitData(validFields()), BOT_TOKEN)).toEqual(user);
  });

  it('отклоняет подписанного, но некорректного пользователя', () => {
    for (const bad of ['not json', JSON.stringify({ id: -1, first_name: 'x' }), JSON.stringify({ id: 1 })]) {
      const initData = signInitData(validFields({ user: bad }));
      expect(() => validateTelegramInitData(initData, BOT_TOKEN)).toThrow('Invalid Telegram user data');
    }
  });
});
