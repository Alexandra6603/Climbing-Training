import { useEffect, useState, type FormEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Search, X } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { exercisesApi, type Exercise } from "../../api/exercises/service";
import { groupsApi, type CoachedGroup } from "../../api/groups/service";
import { workoutsApi } from "../../api/workouts/service";
import type { RepsTarget, TimerParams, WorkoutItem } from "../../api/workouts/types";
import { useAuth } from "../auth/useAuth";
import { exerciseGroups } from "../exercises/exerciseGroups";
import { dateOnly, exerciseParams, parseTarget, repsTargetFields, timerFields, workoutAudience } from "./workoutFormat";
import { useI18n } from "../../i18n/useI18n";
import { TargetOptions } from "./TargetOptions";
import { useLevels } from "../levels/useLevels";

type TimerDraft = Record<keyof TimerParams, string>;
type TargetDraft = Record<keyof RepsTarget, string>;
type Item = { key: string; id?: string; exercise: Exercise; note: string; timer: TimerDraft; target: TargetDraft };

const draft = (value: number | null | undefined) => (value === null || value === undefined ? "" : String(value));

/** Черновик таймера: из сохранённого упражнения тренировки или из параметров упражнения в каталоге. */
const timerDraft = (exercise: Exercise, saved?: WorkoutItem): TimerDraft => ({
  prepSeconds: draft(saved?.prepSeconds ?? 10),
  workSeconds: draft(saved?.workSeconds ?? exercise.workSeconds),
  restSeconds: draft(saved?.restSeconds ?? exercise.restSeconds),
  cycles: draft(saved?.cycles ?? exercise.cycles),
  sets: draft(saved?.sets ?? exercise.sets),
  restBetweenSets: draft(saved?.restBetweenSets ?? exercise.restBetweenSets),
});

/** Черновик задания: из сохранённого упражнения тренировки или подходы/повторения из каталога. */
const targetDraft = (exercise: Exercise, saved?: WorkoutItem): TargetDraft => ({
  sets: draft(saved ? saved.targetSets : exercise.sets),
  reps: draft(saved ? saved.targetReps : exercise.reps),
  weightKg: draft(saved?.targetWeightKg).replace(".", ","),
});

/** Пустые поля — null; подходы и повторения — целые от 1, вес — от 0 (можно с запятой). undefined — ошибка. */
const parseTargetDraft = (target: TargetDraft, withWeight: boolean): RepsTarget | null | undefined => {
  const parsed = {} as RepsTarget;
  for (const { key, decimal } of repsTargetFields) {
    const value = key === "weightKg" && !withWeight ? "" : target[key].trim().replace(",", ".");
    if (!value) { parsed[key] = null; continue; }
    const valid = decimal ? /^\d+(\.\d{1,2})?$/.test(value) : /^\d+$/.test(value) && Number(value) >= 1;
    if (!valid) return undefined;
    parsed[key] = Number(value);
  }
  return Object.values(parsed).every((value) => value === null) ? null : parsed;
};

/** Все поля таймера — целые не меньше минимума, иначе null. */
const parseTimerDraft = (timer: TimerDraft): TimerParams | null => {
  const entries = timerFields.map(({ key, min }) => {
    const value = timer[key].trim();
    return [key, /^\d+$/.test(value) && Number(value) >= min ? Number(value) : null] as const;
  });
  return entries.every(([, value]) => value !== null) ? Object.fromEntries(entries) as TimerParams : null;
};

let itemCounter = 0;
const newItem = (exercise: Exercise, saved?: WorkoutItem): Item => ({
  key: `item-${itemCounter++}`,
  id: saved?.id,
  exercise,
  note: saved?.note ?? "",
  timer: timerDraft(exercise, saved),
  target: targetDraft(exercise, saved),
});

export const WorkoutForm = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t: dict, locale } = useI18n();
  const t = dict.workouts;
  const tc = dict.common;
  const editing = Boolean(id);
  const isTrainer = user?.profileType === "TRAINER";

  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [target, setTarget] = useState(() => {
    const groupId = searchParams.get("groupId");
    const userId = searchParams.get("userId");
    return groupId ? `GROUP:${groupId}` : userId ? `USER:${userId}` : "SELF";
  });
  const [audience, setAudience] = useState("");
  const [catalog, setCatalog] = useState<Exercise[]>([]);
  const [groups, setGroups] = useState<CoachedGroup[]>([]);
  const [category, setCategory] = useState<string>(exerciseGroups[0].id);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [invalidKeys, setInvalidKeys] = useState<Set<string>>(new Set());
  const [addedKey, setAddedKey] = useState<string | null>(null);
  const [levels] = useLevels(isTrainer);
  /** "" — все уровни; null — пока не выбрано вручную, берём уровень группы-адресата. */
  const [levelFilter, setLevelFilter] = useState<string | null>(null);

  // Добавили упражнение из каталога — прокручиваем к нему, чтобы сразу заполнить задание.
  useEffect(() => {
    if (!addedKey) return;
    document.getElementById(addedKey)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [addedKey]);

  const addExercise = (exercise: Exercise) => {
    const item = newItem(exercise);
    setItems((current) => [...current, item]);
    setAddedKey(item.key);
  };

  const updateItem = (key: string, change: (item: Item) => Item) =>
    setItems((current) => current.map((entry) => (entry.key === key ? change(entry) : entry)));

  useEffect(() => {
    const requests: Promise<unknown>[] = [exercisesApi.list("ALL").then(setCatalog)];
    if (isTrainer && !editing) requests.push(groupsApi.list().then(({ coached }) => setGroups(coached)));
    if (id) {
      requests.push(workoutsApi.get(id).then((workout) => {
        if (!workout.canEdit) throw new Error("readonly");
        setName(workout.name);
        setDate(dateOnly(workout.date) ?? "");
        setNote(workout.note ?? "");
        setItems(workout.exercises.map((item) => newItem(item.exercise, item)));
        setAudience(workoutAudience(workout, user?.id ?? ""));
      }));
    }
    Promise.all(requests)
      .catch((loadError) => setError(loadError instanceof Error && loadError.message === "readonly"
        ? t.readonly
        : errorMessage(loadError, t.loadDataFailed)))
      .finally(() => setLoading(false));
  }, [id, editing, isTrainer, user?.id, t]);

  const targetGroupLevel = target.startsWith("GROUP:")
    ? groups.find(({ id: groupId }) => `GROUP:${groupId}` === target)?.levelId ?? ""
    : "";
  const activeLevel = levels.some(({ id: levelId }) => levelId === (levelFilter ?? targetGroupLevel)) ? (levelFilter ?? targetGroupLevel) : "";

  const matches = catalog
    .filter((exercise) => !activeLevel || (exercise.levelIds ?? []).includes(activeLevel))
    .filter((exercise) => (query.trim() ? true : exercise.category === category))
    .filter((exercise) => exercise.name.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale)));

  const move = (index: number, shift: number) => setItems((current) => {
    const next = [...current];
    const [item] = next.splice(index, 1);
    next.splice(index + shift, 0, item);
    return next;
  });

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const invalidTimers = items.filter((item) => item.exercise.format === "TIMER" && !parseTimerDraft(item.timer));
    const invalidTargets = items.filter((item) => item.exercise.format !== "TIMER" && parseTargetDraft(item.target, item.exercise.withWeight) === undefined);
    setInvalidKeys(new Set([...invalidTimers, ...invalidTargets].map(({ key }) => key)));
    const names = (list: Item[]) => list.map(({ exercise }) => tc.quote(exercise.name)).join(", ");
    if (invalidTimers.length) {
      setError(t.invalidTimers(names(invalidTimers)));
      return;
    }
    if (invalidTargets.length) {
      setError(t.invalidTargets(names(invalidTargets)));
      return;
    }
    const input = {
      name: name.trim(),
      date: date || null,
      note: note.trim() || null,
      exercises: items.map((item) => ({
        ...(item.id ? { id: item.id } : {}),
        exerciseId: item.exercise.id,
        note: item.note.trim() || null,
        timer: item.exercise.format === "TIMER" ? parseTimerDraft(item.timer) : null,
        target: item.exercise.format === "TIMER" ? null : parseTargetDraft(item.target, item.exercise.withWeight) ?? null,
      })),
    };
    try {
      setSaving(true);
      setError("");
      const workout = id ? await workoutsApi.update(id, input) : await workoutsApi.create(parseTarget(target), input);
      navigate(`/workouts/${workout.id}`, { replace: true });
    } catch (saveError) {
      setError(errorMessage(saveError, t.saveFailed));
      setSaving(false);
    }
  };

  if (loading) return <div className="timer-form-page">{tc.loading}</div>;

  return (
    <section className="timer-form-page exercise-form-page wk-form-page">
      <button type="button" className="timer-form-back" onClick={() => navigate(-1)}><ArrowLeft size={16} /> {tc.back}</button>
      <p className="timer-eyebrow">{t.formEyebrow}</p>
      <h1 className="timer-form-title">{editing ? t.editTitle : t.newWorkout}</h1>

      <form className="timer-form" onSubmit={save}>
        {error && <p className="timer-form-error" role="alert">{error}</p>}

        {editing ? (
          <p className="wk-panel-hint">{t.forWhom}: <strong>{audience}</strong></p>
        ) : isTrainer && (
          <label className="timer-field">
            <span>{t.forWhom}</span>
            <select className="wk-select" value={target} onChange={(event) => setTarget(event.target.value)}>
              <TargetOptions groups={groups} />
            </select>
          </label>
        )}

        <div className="timer-form-grid">
          <label className="timer-field">
            <span>{t.name}</span>
            <input type="text" value={name} onChange={(event) => setName(event.target.value)} placeholder={t.namePlaceholder} maxLength={100} required />
          </label>
          <label className="timer-field">
            <span>{t.date} <small>{t.optional}</small></span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
        </div>

        <label className="timer-field">
          <span>{t.note} <small>{t.optional}</small></span>
          <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={2000} placeholder={t.notePlaceholder} />
        </label>

        <fieldset className="exercise-form-fieldset">
          <legend>{t.exercisesLegend(items.length)}</legend>
          {items.length ? (
            <ol className="wk-items">
              {items.map((item, index) => (
                <li key={item.key} id={item.key} className={`wk-item${invalidKeys.has(item.key) ? " is-invalid" : ""}${addedKey === item.key ? " is-added" : ""}`}>
                  <span className="exercise-item-number">{String(index + 1).padStart(2, "0")}</span>
                  <div className="wk-item-body">
                    <strong>{item.exercise.name}</strong>
                    {item.exercise.format !== "TIMER" && (
                      <div className="wk-timer-grid" role="group" aria-label={t.targetFor(item.exercise.name)}>
                        {repsTargetFields.filter(({ key }) => key !== "weightKg" || item.exercise.withWeight).map(({ key, label, decimal }) => (
                          <label key={key} className="wk-timer-field">
                            <span>{label}</span>
                            <input
                              type="text"
                              inputMode={decimal ? "decimal" : "numeric"}
                              value={item.target[key]}
                              placeholder="—"
                              onChange={(event) => updateItem(item.key, (entry) => ({ ...entry, target: { ...entry.target, [key]: event.target.value.trim() } }))}
                            />
                          </label>
                        ))}
                      </div>
                    )}
                    {item.exercise.format === "TIMER" && (
                      <div className="wk-timer-grid" role="group" aria-label={t.timerFor(item.exercise.name)}>
                        {timerFields.map(({ key, label }) => (
                          <label key={key} className="wk-timer-field">
                            <span>{label}</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              value={item.timer[key]}
                              required
                              onChange={(event) => updateItem(item.key, (entry) => ({ ...entry, timer: { ...entry.timer, [key]: event.target.value.trim() } }))}
                            />
                          </label>
                        ))}
                      </div>
                    )}
                    <input
                      className="wk-item-note-input"
                      value={item.note}
                      onChange={(event) => updateItem(item.key, (entry) => ({ ...entry, note: event.target.value }))}
                      placeholder={t.commentPlaceholder}
                      maxLength={300}
                      aria-label={t.commentFor(item.exercise.name)}
                    />
                  </div>
                  <div className="wk-item-actions">
                    <button type="button" className="timer-icon-button" aria-label={t.moveUp} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={14} /></button>
                    <button type="button" className="timer-icon-button" aria-label={t.moveDown} disabled={index === items.length - 1} onClick={() => move(index, 1)}><ArrowDown size={14} /></button>
                    <button type="button" className="timer-icon-button" aria-label={t.remove} onClick={() => setItems((current) => current.filter(({ key }) => key !== item.key))}><X size={14} /></button>
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="wk-panel-hint">{t.addFromCatalog}</p>}
        </fieldset>

        <fieldset className="exercise-form-fieldset">
          <legend>{t.catalog}</legend>
          <div className="exercise-form-options exercise-form-groups">
            {exerciseGroups.map(({ id: groupId, title, icon: Icon }) => (
              <button type="button" key={groupId} className={`exercise-form-option${!query.trim() && category === groupId ? " is-active" : ""}`} onClick={() => { setCategory(groupId); setQuery(""); }}>
                <Icon size={16} aria-hidden="true" /> {title}
              </button>
            ))}
          </div>
          <div className="wk-picker-filters">
            <label className="exercise-search wk-picker-search">
              <Search size={17} aria-hidden="true" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.searchAll} />
              <span>{matches.length}</span>
            </label>
            {levels.length > 0 && (
              <select className="wk-select" aria-label={dict.levels.filter} value={activeLevel} onChange={(event) => setLevelFilter(event.target.value)}>
                <option value="">{dict.levels.allLevels}</option>
                {levels.map((level) => <option key={level.id} value={level.id}>{level.name}</option>)}
              </select>
            )}
          </div>
          <ul className="wk-picker">
            {matches.map((exercise) => (
              <li key={exercise.id}>
                <button type="button" className="wk-picker-item" onClick={() => addExercise(exercise)}>
                  <span><strong>{exercise.name}</strong>{exerciseParams(exercise) && <small>{exerciseParams(exercise)}</small>}</span>
                  {exercise.userId && <span className="exercise-own-badge">{t.mine}</span>}
                  <Plus size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
            {!matches.length && <li className="wk-panel-hint">{activeLevel ? dict.levels.emptyForLevel : t.nothingFound}</li>}
          </ul>
        </fieldset>

        <div className="timer-form-actions">
          <button type="button" className="timer-reset" onClick={() => navigate(-1)}>{tc.cancel}</button>
          <button type="submit" className="timer-primary" disabled={saving || !name.trim()}>
            {saving ? tc.saving : editing ? t.saveChanges : t.create}
          </button>
        </div>
      </form>
    </section>
  );
};
