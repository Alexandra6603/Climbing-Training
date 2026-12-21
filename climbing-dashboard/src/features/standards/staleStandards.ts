import type { StandardsAttempt } from "../../api/standards/types";

/** Сколько последних завершённых сдач подряд норматив должен пропустить, чтобы его можно было скрыть. */
export const STALE_AFTER_MISSES = 3;

/**
 * Нормативы, которые не сдавались в последних трёх завершённых сдачах подряд.
 * Норматив с уже введённым значением в текущей (незавершённой) сдаче не скрываем.
 */
export function staleStandardIds(standardIds: string[], attempts: StandardsAttempt[]): Set<string> {
  const recent = attempts
    .filter((attempt) => attempt.status === "completed")
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, STALE_AFTER_MISSES);
  if (recent.length < STALE_AFTER_MISSES) return new Set();

  const inProgress = attempts.filter((attempt) => attempt.status === "inProgress");
  return new Set(standardIds.filter((id) =>
    recent.every((attempt) => attempt.values[id] === undefined)
    && inProgress.every((attempt) => attempt.values[id] === undefined)));
}
