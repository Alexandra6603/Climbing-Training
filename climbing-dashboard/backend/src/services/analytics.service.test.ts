import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../db/prisma.js';
import { normalizePath, parseSummaryOptions, recordEvent } from './analytics.service.js';

vi.mock('../db/prisma.js', () => ({ prisma: { analyticsEvent: { create: vi.fn() } } }));
const events = vi.mocked(prisma.analyticsEvent);

beforeEach(() => vi.clearAllMocks());

describe('normalizePath', () => {
  it('заменяет идентификаторы шаблонами', () => {
    expect(normalizePath('/workouts/cmj4x1y2z0000abcd1234efgh/edit')).toBe('/workouts/:id/edit');
    expect(normalizePath('/standards/student/cmj4x1y2z0000abcd1234efgh')).toBe('/standards/student/:id');
    expect(normalizePath('/join/AbCdEf')).toBe('/join/:code');
    expect(normalizePath('/timer/edit/42')).toBe('/timer/edit/:id');
  });

  it('оставляет обычные экраны и отрезает query', () => {
    expect(normalizePath('/timer/list?x=1#top')).toBe('/timer/list');
    expect(normalizePath('/workouts/new')).toBe('/workouts/new');
    expect(normalizePath('/')).toBe('/');
  });

  it('отклоняет не-пути', () => {
    expect(normalizePath('https://evil.test/')).toBeNull();
    expect(normalizePath(42)).toBeNull();
  });
});

describe('recordEvent', () => {
  it('сохраняет просмотр экрана с шаблоном пути', async () => {
    await recordEvent('user-1', { type: 'PAGE_VIEW', path: '/groups/cmj4x1y2z0000abcd1234efgh', platform: 'telegram' });
    expect(events.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', type: 'PAGE_VIEW', path: '/groups/:id', platform: 'telegram' },
    });
  });

  it('незнакомую платформу не пишет, неизвестный тип отклоняет', async () => {
    await recordEvent('user-1', { type: 'APP_OPEN', platform: 'ios' });
    expect(events.create).toHaveBeenCalledWith({ data: { userId: 'user-1', type: 'APP_OPEN', path: null, platform: null } });
    await expect(recordEvent('user-1', { type: 'DROP_TABLE' })).rejects.toMatchObject({ status: 400 });
    await expect(recordEvent('user-1', { type: 'PAGE_VIEW' })).rejects.toMatchObject({ status: 400 });
  });
});

describe('parseSummaryOptions', () => {
  it('по умолчанию — 30 дней, UTC, без администраторов', () => {
    expect(parseSummaryOptions({})).toEqual({ days: 30, timeZone: 'UTC', includeAdmins: false });
  });

  it('проверяет период и часовой пояс', () => {
    expect(parseSummaryOptions({ days: '7', tz: 'Europe/Moscow', includeAdmins: 'true' }))
      .toEqual({ days: 7, timeZone: 'Europe/Moscow', includeAdmins: true });
    expect(() => parseSummaryOptions({ days: '13' })).toThrow();
    expect(() => parseSummaryOptions({ tz: "UTC'; DROP TABLE" })).toThrow();
  });
});
