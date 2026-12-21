import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { languageFromCode, requestLanguage } from './language.js';
import { translateMessage } from './messages.js';

const SRC = join(import.meta.dirname, '..');
/** Файлы, где русский текст — не сообщения API: письма, логи настройки почты, тексты по умолчанию. */
const SKIP = ['generated', 'mail', 'i18n', 'timers.service.ts', 'admin.route.ts'];

const sourceFiles = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  if (SKIP.includes(name)) return [];
  const path = join(dir, name);
  if (statSync(path).isDirectory()) return sourceFiles(path);
  return name.endsWith('.ts') && !name.endsWith('.test.ts') ? [path] : [];
});

/** Русские строки в одинарных кавычках вне комментариев. */
const russianLiterals = () => sourceFiles(SRC).flatMap((file) => readFileSync(file, 'utf8')
  .split('\n')
  .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
  .map((line) => line.replace(/\/\/ .*$/, ''))
  .flatMap((line) => [...line.matchAll(/'([^']*[А-Яа-яЁё][^']*)'/g)].map((match) => ({ file, text: match[1] }))));

/** Подписи полей и тестовые имена, которые сами по себе не уходят в ответ. */
const NOT_MESSAGES = new Set(['Название', 'Подходы', 'Повторения', 'Вес', 'Комментарий к упражнению', 'Заметка', 'Локальный тренер', 'Локальный тестовый аккаунт', 'целое ']);

describe('translateMessage', () => {
  it('у каждого русского сообщения API есть английский перевод', () => {
    const missing = russianLiterals()
      .filter(({ text }) => !NOT_MESSAGES.has(text))
      .filter(({ text }) => translateMessage(text, 'en') === text)
      .map(({ file, text }) => `${file.replace(SRC, 'src')}: ${text}`);
    expect(missing).toEqual([]);
  });

  it('переводит сообщения с подстановками', () => {
    expect(translateMessage('Пароль должен быть не короче 8 символов.', 'en')).toBe('Password must be at least 8 characters.');
    expect(translateMessage('Подходы: целое число от 1 до 100.', 'en')).toBe('Sets: a whole number from 1 to 100.');
    expect(translateMessage('Вес: число от 0 до 500.', 'en')).toBe('Weight: a number from 0 to 500.');
    expect(translateMessage('Заметка: не больше 2000 символов.', 'en')).toBe('Note: at most 2000 characters.');
    expect(translateMessage('Период — одно из: 7, 30, 90 дней.', 'en')).toBe('Period must be one of: 7, 30, 90 days.');
  });

  it('для русского и неизвестных сообщений возвращает текст как есть', () => {
    expect(translateMessage('Неверная почта или пароль.', 'ru')).toBe('Неверная почта или пароль.');
    expect(translateMessage('Something else', 'en')).toBe('Something else');
  });
});

describe('язык запроса', () => {
  it('русский для русскоязычных кодов, английский для остальных', () => {
    expect(languageFromCode('ru-RU')).toBe('ru');
    expect(languageFromCode('uk')).toBe('ru');
    expect(languageFromCode('en-US')).toBe('en');
    expect(languageFromCode('de')).toBe('en');
    expect(languageFromCode('')).toBeNull();
  });

  it('берёт первый язык из Accept-Language, без заголовка — русский', () => {
    const req = (value?: string) => ({ header: () => value }) as never;
    expect(requestLanguage(req('en-US,en;q=0.9,ru;q=0.8'))).toBe('en');
    expect(requestLanguage(req('ru'))).toBe('ru');
    expect(requestLanguage(req())).toBe('ru');
  });
});
