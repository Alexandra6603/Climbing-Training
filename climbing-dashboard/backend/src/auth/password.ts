import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/**
 * Пароли хешируются scrypt из node:crypto: медленная функция с затратой памяти,
 * поэтому перебор утёкшей базы на видеокартах дорог. Параметры — вариант OWASP
 * (N=2^15, r=8, p=3): ~32 МБ памяти на одну проверку.
 *
 * Формат хранения: scrypt$N$r$p$соль$хеш (base64url). Параметры лежат в самой строке,
 * поэтому их можно усилить позже — старые хеши продолжат проверяться, а needsRehash
 * подскажет перехешировать пароль при следующем входе.
 */
const PARAMS = { N: 2 ** 15, r: 8, p: 3 } as const;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

export const PASSWORD_MIN_LENGTH = 8;
/** Верхняя граница защищает сервер от хеширования мегабайтных строк. */
export const PASSWORD_MAX_LENGTH = 128;

const derive = (password: string, salt: Buffer, options: { N: number; r: number; p: number }) =>
  new Promise<Buffer>((resolve, reject) => {
    const scryptOptions: ScryptOptions = { ...options, maxmem: 256 * options.N * options.r };
    scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, scryptOptions, (error, key) =>
      error ? reject(error) : resolve(key));
  });

export async function hashPassword(password: string) {
  const salt = randomBytes(SALT_LENGTH);
  const key = await derive(password, salt, PARAMS);
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64url'), key.toString('base64url')].join('$');
}

function parse(stored: string) {
  const [scheme, n, r, p, salt, key] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !key) return null;
  const options = { N: Number(n), r: Number(r), p: Number(p) };
  if (!Object.values(options).every((value) => Number.isInteger(value) && value > 0)) return null;
  return { options, salt: Buffer.from(salt, 'base64url'), key: Buffer.from(key, 'base64url') };
}

export async function verifyPassword(password: string, stored: string) {
  const parsed = parse(stored);
  if (!parsed) return false;
  const actual = await derive(password, parsed.salt, parsed.options);
  return actual.length === parsed.key.length && timingSafeEqual(actual, parsed.key);
}

export function needsRehash(stored: string) {
  const parsed = parse(stored);
  return !parsed || parsed.options.N !== PARAMS.N || parsed.options.r !== PARAMS.r || parsed.options.p !== PARAMS.p;
}

/**
 * Хеш несуществующего пароля: при входе с неизвестной почтой всё равно тратим время
 * на проверку, чтобы по скорости ответа нельзя было узнать, зарегистрирована ли почта.
 */
let dummyHash: Promise<string> | undefined;
export const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(16).toString('hex')));
