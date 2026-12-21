import { useEffect, useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { errorMessage } from "../../api/api";
import { groupsApi, type CoachedGroup } from "../../api/groups/service";
import { workoutsApi } from "../../api/workouts/service";
import type { Workout } from "../../api/workouts/types";
import { useAuth } from "../auth/useAuth";
import { useT } from "../../i18n/useI18n";
import { TargetOptions } from "./TargetOptions";
import { dateOnly, parseTarget } from "./workoutFormat";

type Row = { key: number; date: string; target: string };

const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

/** Адресат исходной тренировки в формате <select>. */
const sourceTarget = (workout: Workout, userId: string) => {
  if (workout.groupId) return `GROUP:${workout.groupId}`;
  if (workout.userId && workout.userId !== userId) return `USER:${workout.userId}`;
  return "SELF";
};

let rowCounter = 0;

/**
 * Копирование тренировки на другие даты и/или другим адресатам.
 * По умолчанию предлагает ту же группу через неделю — самый частый случай.
 */
export const WorkoutCopy = ({ workout, onClose, onCopied }: { workout: Workout; onClose: () => void; onCopied: (count: number) => void }) => {
  const t = useT().workouts;
  const tc = useT().common;
  const { user } = useAuth();
  const isTrainer = user?.profileType === "TRAINER";
  const [groups, setGroups] = useState<CoachedGroup[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(workout.name);
  const [rows, setRows] = useState<Row[]>(() => {
    const date = dateOnly(workout.date);
    return [{ key: rowCounter++, date: date ? addDays(date, 7) : "", target: isTrainer ? sourceTarget(workout, user?.id ?? "") : "SELF" }];
  });

  useEffect(() => {
    if (!isTrainer) return;
    groupsApi.list()
      .then(({ coached }) => setGroups(coached))
      .catch((loadError) => setError(errorMessage(loadError, t.loadFailed)));
  }, [isTrainer, t]);

  const update = (key: number, change: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));

  /** Новая строка — копия последней, на неделю позже. */
  const addRow = () => setRows((current) => {
    const last = current[current.length - 1];
    return [...current, { key: rowCounter++, date: last?.date ? addDays(last.date, 7) : "", target: last?.target ?? "SELF" }];
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const copies = rows.map(({ date, target }) => ({ date: date || null, target: parseTarget(target) }));
      const { ids } = await workoutsApi.copy(workout.id, copies, name.trim());
      onCopied(ids.length);
    } catch (copyError) {
      setError(errorMessage(copyError, t.copyFailed));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="wk-panel" onSubmit={submit}>
      <p className="wk-panel-title">{t.copyTitle}</p>
      <p className="wk-panel-hint">{t.copyHint}</p>
      {error && <p className="timer-form-error" role="alert">{error}</p>}
      <label className="timer-field">
        <span>{t.name}</span>
        <input type="text" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required />
      </label>
      <ul className="wk-copy-rows">
        {rows.map((row) => (
          <li key={row.key} className="wk-copy-row">
            <input type="date" className="wk-select" aria-label={t.date} value={row.date} onChange={(event) => update(row.key, { date: event.target.value })} />
            {isTrainer && (
              <select className="wk-select" aria-label={t.forWhom} value={row.target} onChange={(event) => update(row.key, { target: event.target.value })}>
                <TargetOptions groups={groups} />
              </select>
            )}
            <button type="button" className="timer-icon-button" aria-label={t.remove} disabled={rows.length === 1}
              onClick={() => setRows((current) => current.filter(({ key }) => key !== row.key))}><X size={14} /></button>
          </li>
        ))}
      </ul>
      <div className="timer-form-actions wk-copy-actions">
        <button type="button" className="timer-reset wk-small-button" onClick={addRow} disabled={rows.length >= 30}><Plus size={14} /> {t.copyAddRow}</button>
        <span className="wk-copy-spacer" />
        <button type="button" className="timer-reset" onClick={onClose}>{tc.cancel}</button>
        <button type="submit" className="timer-primary" disabled={saving || !name.trim()}>{saving ? t.copying : t.copySubmit(rows.length)}</button>
      </div>
    </form>
  );
};
