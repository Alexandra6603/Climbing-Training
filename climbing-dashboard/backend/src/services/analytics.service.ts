import { prisma } from '../db/prisma.js';
import { badRequest } from '../http/errors.js';

/**
 * Внутренняя аналитика: сколько раз открывали приложение, какие экраны смотрели, кто и как часто.
 * Пишут все вошедшие пользователи, читает только администратор (routes/admin.route.ts).
 */
export const EVENT_APP_OPEN = 'APP_OPEN';
export const EVENT_PAGE_VIEW = 'PAGE_VIEW';
const EVENT_TYPES = new Set([EVENT_APP_OPEN, EVENT_PAGE_VIEW]);
const PLATFORMS = new Set(['telegram', 'web']);
const MAX_PATH_LENGTH = 120;

/** Код приглашения, cuid, uuid, число — всё это идентификаторы, а не экраны. */
const looksLikeId = (segment: string) =>
  /^\d+$/.test(segment) ||
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment) ||
  (segment.length >= 16 && /^[a-z0-9_-]+$/i.test(segment) && /\d/.test(segment));

/** /workouts/ck…x9/edit?x=1 → /workouts/:id/edit. Экраны считаются вместе, а не по каждой тренировке. */
export function normalizePath(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const pathname = input.split(/[?#]/)[0].trim();
  if (!pathname.startsWith('/')) return null;
  const segments = pathname.split('/').filter(Boolean).map((segment, index, all) => {
    if (index > 0 && (all[index - 1] === 'join')) return ':code';
    return looksLikeId(segment) ? ':id' : segment.toLowerCase();
  });
  const path = `/${segments.join('/')}`;
  return path.length > MAX_PATH_LENGTH ? path.slice(0, MAX_PATH_LENGTH) : path;
}

export async function recordEvent(userId: string, body: unknown) {
  const input = (body ?? {}) as Record<string, unknown>;
  const type = input.type;
  if (typeof type !== 'string' || !EVENT_TYPES.has(type)) throw badRequest('Неизвестный тип события.');
  const path = normalizePath(input.path);
  if (type === EVENT_PAGE_VIEW && !path) throw badRequest('Нужен путь экрана.');
  const platform = typeof input.platform === 'string' && PLATFORMS.has(input.platform) ? input.platform : null;
  await prisma.analyticsEvent.create({ data: { userId, type, path, platform } });
}

const PERIODS = [1, 7, 30, 90, 365];

export type SummaryOptions = { days: number; timeZone: string; includeAdmins: boolean };

export function parseSummaryOptions(query: Record<string, unknown>): SummaryOptions {
  const days = Number(query.days ?? 30);
  if (!PERIODS.includes(days)) throw badRequest(`Период — одно из: ${PERIODS.join(', ')} дней.`);
  const timeZone = typeof query.tz === 'string' && query.tz ? query.tz : 'UTC';
  try {
    new Intl.DateTimeFormat('en', { timeZone });
  } catch {
    throw badRequest('Неизвестный часовой пояс.');
  }
  return { days, timeZone, includeAdmins: query.includeAdmins === 'true' };
}

const num = (value: bigint | number | null | undefined) => Number(value ?? 0);

/** Дни периода по местному времени: в графике есть и дни без заходов. */
function dayKeys(days: number, timeZone: string, now: Date) {
  const format = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const keys = new Set<string>();
  for (let i = days - 1; i >= 0; i -= 1) keys.add(format.format(new Date(now.getTime() - i * 86_400_000)));
  return [...keys];
}

export async function getSummary({ days, timeZone, includeAdmins }: SummaryOptions, now = new Date()) {
  const since = new Date(now.getTime() - days * 86_400_000);
  // Свои заходы администратор по умолчанию не считает — иначе тестирование раздувает цифры.
  const admins = includeAdmins ? [true, false] : [false];

  const [totals] = await prisma.$queryRaw<{ opens: bigint; views: bigint; users: bigint }[]>`
    SELECT count(*) FILTER (WHERE e.type = 'APP_OPEN') AS opens,
           count(*) FILTER (WHERE e.type = 'PAGE_VIEW') AS views,
           count(DISTINCT e."userId") AS users
    FROM "AnalyticsEvent" e JOIN "User" u ON u.id = e."userId"
    WHERE e."createdAt" >= ${since} AND u."isAdmin" = ANY(${admins})`;

  const [active] = await prisma.$queryRaw<{ day: bigint; week: bigint; month: bigint }[]>`
    SELECT count(DISTINCT e."userId") FILTER (WHERE e."createdAt" >= ${new Date(now.getTime() - 86_400_000)}) AS day,
           count(DISTINCT e."userId") FILTER (WHERE e."createdAt" >= ${new Date(now.getTime() - 7 * 86_400_000)}) AS week,
           count(DISTINCT e."userId") AS month
    FROM "AnalyticsEvent" e JOIN "User" u ON u.id = e."userId"
    WHERE e."createdAt" >= ${new Date(now.getTime() - 30 * 86_400_000)} AND u."isAdmin" = ANY(${admins})`;

  const dailyRows = await prisma.$queryRaw<{ day: string; opens: bigint; views: bigint; users: bigint }[]>`
    SELECT to_char((e."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS day,
           count(*) FILTER (WHERE e.type = 'APP_OPEN') AS opens,
           count(*) FILTER (WHERE e.type = 'PAGE_VIEW') AS views,
           count(DISTINCT e."userId") AS users
    FROM "AnalyticsEvent" e JOIN "User" u ON u.id = e."userId"
    WHERE e."createdAt" >= ${since} AND u."isAdmin" = ANY(${admins})
    GROUP BY 1`;

  const hourRows = await prisma.$queryRaw<{ hour: number; opens: bigint }[]>`
    SELECT extract(hour FROM (e."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone})::int AS hour,
           count(*) AS opens
    FROM "AnalyticsEvent" e JOIN "User" u ON u.id = e."userId"
    WHERE e."createdAt" >= ${since} AND e.type = 'APP_OPEN' AND u."isAdmin" = ANY(${admins})
    GROUP BY 1`;

  const pages = await prisma.$queryRaw<{ path: string; views: bigint; users: bigint }[]>`
    SELECT e.path, count(*) AS views, count(DISTINCT e."userId") AS users
    FROM "AnalyticsEvent" e JOIN "User" u ON u.id = e."userId"
    WHERE e."createdAt" >= ${since} AND e.type = 'PAGE_VIEW' AND u."isAdmin" = ANY(${admins})
    GROUP BY e.path ORDER BY views DESC LIMIT 20`;

  const platforms = await prisma.$queryRaw<{ platform: string | null; opens: bigint }[]>`
    SELECT e.platform, count(*) AS opens
    FROM "AnalyticsEvent" e JOIN "User" u ON u.id = e."userId"
    WHERE e."createdAt" >= ${since} AND e.type = 'APP_OPEN' AND u."isAdmin" = ANY(${admins})
    GROUP BY e.platform ORDER BY opens DESC`;

  const people = await prisma.$queryRaw<{
    id: string; firstName: string; lastName: string | null; username: string | null; profileType: string | null;
    opens: bigint; views: bigint; activeDays: bigint; lastSeen: Date;
  }[]>`
    SELECT u.id, u."firstName", u."lastName", u.username, u."profileType",
           count(*) FILTER (WHERE e.type = 'APP_OPEN') AS opens,
           count(*) FILTER (WHERE e.type = 'PAGE_VIEW') AS views,
           count(DISTINCT ((e."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone})::date) AS "activeDays",
           max(e."createdAt") AS "lastSeen"
    FROM "AnalyticsEvent" e JOIN "User" u ON u.id = e."userId"
    WHERE e."createdAt" >= ${since} AND u."isAdmin" = ANY(${admins})
    GROUP BY u.id ORDER BY "lastSeen" DESC LIMIT 100`;

  const userFilter = includeAdmins ? {} : { isAdmin: false };
  const [totalUsers, newUsers, trainers, climbers, workouts, exercises, groups, standards] = await Promise.all([
    prisma.user.count({ where: userFilter }),
    prisma.user.count({ where: { ...userFilter, createdAt: { gte: since } } }),
    prisma.user.count({ where: { ...userFilter, profileType: 'TRAINER' } }),
    prisma.user.count({ where: { ...userFilter, profileType: 'CLIMBER' } }),
    prisma.workout.count({ where: { createdAt: { gte: since }, createdBy: userFilter } }),
    prisma.exercise.count({ where: { createdAt: { gte: since }, userId: { not: null }, user: { is: userFilter } } }),
    prisma.group.count({ where: { createdAt: { gte: since }, trainer: userFilter } }),
    prisma.standardsAttempt.count({ where: { date: { gte: since }, userId: { not: null }, user: { is: userFilter } } }),
  ]);

  const byDay = new Map(dailyRows.map((row) => [row.day, row]));
  const byHour = new Map(hourRows.map((row) => [row.hour, num(row.opens)]));

  return {
    period: { days, timeZone, includeAdmins, since: since.toISOString() },
    totals: { opens: num(totals?.opens), views: num(totals?.views), users: num(totals?.users) },
    active: { day: num(active?.day), week: num(active?.week), month: num(active?.month) },
    daily: dayKeys(days, timeZone, now).map((day) => {
      const row = byDay.get(day);
      return { day, opens: num(row?.opens), views: num(row?.views), users: num(row?.users) };
    }),
    hours: Array.from({ length: 24 }, (_, hour) => ({ hour, opens: byHour.get(hour) ?? 0 })),
    pages: pages.map((row) => ({ path: row.path, views: num(row.views), users: num(row.users) })),
    platforms: platforms.map((row) => ({ platform: row.platform ?? 'unknown', opens: num(row.opens) })),
    people: people.map((row) => ({
      id: row.id,
      name: [row.firstName, row.lastName].filter(Boolean).join(' '),
      username: row.username,
      profileType: row.profileType,
      opens: num(row.opens),
      views: num(row.views),
      activeDays: num(row.activeDays),
      lastSeen: row.lastSeen.toISOString(),
    })),
    users: { total: totalUsers, new: newUsers, trainers, climbers },
    content: { workouts, exercises, groups, standards },
  };
}
