import { useEffect, useRef, useState } from "react";
import { Check, Pencil, Plus, Search, Tag, Trash2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { exercisesApi, type Exercise } from "../../api/exercises/service";
import { errorMessage } from "../../api/api";
import { exerciseGroups as groups, findExerciseGroup } from "./exerciseGroups";
import { standardsApi } from "../../api/standards/service";
import type { StandardsAttempt } from "../../api/standards/types";
import { useI18n } from "../../i18n/useI18n";
import { useAuth } from "../auth/useAuth";
import { levelsApi } from "../../api/levels/service";
import { LevelChips, LevelToggles } from "../levels/LevelToggles";
import { useLevels } from "../levels/useLevels";


const latestCompletedAttempt = (attempts: StandardsAttempt[]) => attempts
  .filter(({ status }) => status === "completed")
  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];

export const ExerciseCatalog = () => {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [attempt, setAttempt] = useState<StandardsAttempt | undefined>();
  const [query, setQuery] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t: dict, locale } = useI18n();
  const t = dict.exercises;
  const tc = dict.common;
  const formatSeconds = (seconds: number) => t.seconds(seconds);
  const formatWeight = (value: number) => t.weight(value.toLocaleString(locale, { maximumFractionDigits: 1 }));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Exercise | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { user } = useAuth();
  const [levels] = useLevels(user?.profileType === "TRAINER");

  const levelRequests = useRef(new Map<string, number>());
  /** Упражнение, у которого сейчас открыт выбор уровней. */
  const [levelsOpenId, setLevelsOpenId] = useState<string | null>(null);

  /**
   * Отметки сохраняем сразу; при ошибке возвращаем как было. Ответ применяем, только если он
   * на последний запрос по этому упражнению, — иначе запоздавший ответ затрёт новые отметки.
   */
  const setExerciseLevels = async (exercise: Exercise, levelIds: string[]) => {
    const replace = (ids: string[]) => setExercises((current) => current.map((entry) => (entry.id === exercise.id ? { ...entry, levelIds: ids } : entry)));
    const request = (levelRequests.current.get(exercise.id) ?? 0) + 1;
    levelRequests.current.set(exercise.id, request);
    const isLatest = () => levelRequests.current.get(exercise.id) === request;
    replace(levelIds);
    try {
      const saved = await levelsApi.setExerciseLevels(exercise.id, levelIds);
      if (isLatest()) replace(saved);
    } catch (saveError) {
      if (isLatest()) replace(exercise.levelIds ?? []);
      setError(errorMessage(saveError, dict.levels.markFailed));
    }
  };

  useEffect(() => {
    exercisesApi.list("ALL")
      .then(setExercises)
      .catch(() => setError(t.loadFailed))
      .finally(() => setLoading(false));
    standardsApi.getStandardsAttempts()
      .then((attempts) => setAttempt(latestCompletedAttempt(attempts)))
      .catch(() => setAttempt(undefined));
  }, [t]);

  const activeGroup = findExerciseGroup(searchParams.get("group"));
  /** Фильтр по уровню тренера: id уровня или "" — все. Уровень, которого больше нет, не фильтрует. */
  const levelParam = searchParams.get("level") ?? "";
  const activeLevel = levels.some(({ id }) => id === levelParam) ? levelParam : "";
  const updateParams = (change: Record<string, string>) => {
    const next = { group: activeGroup.id, ...(activeLevel ? { level: activeLevel } : {}), ...change };
    setSearchParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value)), { replace: true });
  };
  const selectGroup = (groupId: string) => updateParams({ group: groupId });
  const byLevel = activeLevel ? exercises.filter((exercise) => (exercise.levelIds ?? []).includes(activeLevel)) : exercises;

  const deleteExercise = async () => {
    if (!pendingDelete) return;
    try {
      setDeleting(true);
      await exercisesApi.delete(pendingDelete.id);
      setExercises((current) => current.filter(({ id }) => id !== pendingDelete.id));
    } catch (deleteError) {
      setError(errorMessage(deleteError, t.deleteFailed));
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };
  const ActiveIcon = activeGroup.icon;
  const filteredExercises = byLevel.filter((exercise) => exercise.category === activeGroup.id).filter((exercise) =>
    `${exercise.name} ${exercise.description ?? ""}`.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale)),
  );

  const formatLoad = (exercise: Exercise) => {
    if (exercise.loadPercent === null) return null;
    const left = exercise.loadStandardLeft ? attempt?.values[exercise.loadStandardLeft] : undefined;
    const right = exercise.loadStandardRight ? attempt?.values[exercise.loadStandardRight] : undefined;
    const value = (standard: number | string | undefined) => standard === undefined
      ? null
      : formatWeight(Number(standard) * exercise.loadPercent! / 100);

    const details = left !== undefined || right !== undefined
      ? t.loadSides(value(left) ?? "—", value(right) ?? "—")
      : t.loadMissing;
    return `${t.loadOfStandard(exercise.loadPercent)} · ${details}`;
  };

  return (
    <section className="exercise-library">
      <header className="exercise-library-header">
        <div>
          <p className="exercise-library-eyebrow">{t.eyebrow}</p>
          <h1>{t.title}</h1>
          <p className="exercise-library-intro">{t.intro}</p>
        </div>
        <div className="exercise-library-count"><strong>{exercises.length}</strong><span>{t.countLabel(exercises.length)}</span></div>
      </header>

      <nav className="exercise-block-nav" aria-label={t.groupsLabel}>
        {groups.map(({ id, title, icon: Icon }) => (
          <button
            type="button"
            key={id}
            className={`exercise-block-tab${id === activeGroup.id ? " is-active" : ""}`}
            aria-pressed={id === activeGroup.id}
            onClick={() => selectGroup(id)}
          >
            <Icon size={17} aria-hidden="true" />
            <span>{title}</span>
            <small>{byLevel.filter((exercise) => exercise.category === id).length}</small>
          </button>
        ))}
      </nav>

      <div className="exercise-block-heading">
        <div className="exercise-block-icon"><ActiveIcon size={20} /></div>
        <div><h2>{activeGroup.title}</h2><p>{activeGroup.description}</p></div>
      </div>

      <div className="exercise-toolbar">
        <label className="exercise-search">
          <Search size={17} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} />
          <span>{filteredExercises.length}</span>
        </label>
        {levels.length > 0 && (
          <select className="wk-select exercise-level-filter" aria-label={dict.levels.filter} value={activeLevel} onChange={(event) => updateParams({ level: event.target.value })}>
            <option value="">{dict.levels.allLevels}</option>
            {levels.map((level) => <option key={level.id} value={level.id}>{level.name}</option>)}
          </select>
        )}
        <button type="button" className="exercise-add-button" onClick={() => navigate(`/exercises/add?group=${activeGroup.id}`)}>
          <Plus size={16} aria-hidden="true" /> {t.add}
        </button>
      </div>

      {loading ? <div className="exercise-empty">{t.loading}</div> : error ? (
        <div className="exercise-empty" role="alert">{error}</div>
      ) : filteredExercises.length ? (
        <ul className="exercise-list exercise-list-catalog">
          {filteredExercises.map((exercise, index) => {
            const load = formatLoad(exercise);
            const own = exercise.userId !== null;
            const hasTimer = exercise.workSeconds !== null && exercise.restSeconds !== null && exercise.cycles !== null && exercise.sets !== null && exercise.restBetweenSets !== null;
            return (
              <li className={`exercise-card${own ? " is-own" : ""}`} key={exercise.id}>
                <div className="exercise-card-header">
                  <span className="exercise-item-number">{String(index + 1).padStart(2, "0")}</span>
                  <h3>{exercise.name}</h3>
                  {own && <span className="exercise-own-badge">{t.mine}</span>}
                  {(own || levels.length > 0) && (
                    <div className="exercise-card-actions">
                      {levels.length > 0 && (
                        <button type="button" className={`timer-icon-button${levelsOpenId === exercise.id ? " timer-icon-primary" : ""}`} aria-label={dict.levels.editNamed(exercise.name)} aria-expanded={levelsOpenId === exercise.id}
                          onClick={() => setLevelsOpenId((current) => (current === exercise.id ? null : exercise.id))}>
                          <Tag size={15} />
                        </button>
                      )}
                      {own && (<>
                      <button type="button" className="timer-icon-button" aria-label={t.editNamed(exercise.name)} onClick={() => navigate(`/exercises/edit/${exercise.id}`)}>
                        <Pencil size={15} />
                      </button>
                      <button type="button" className="timer-icon-button" aria-label={t.deleteNamed(exercise.name)} onClick={() => setPendingDelete(exercise)}>
                        <Trash2 size={15} />
                      </button>
                      </>)}
                    </div>
                  )}
                </div>
                {exercise.description && <p className="exercise-card-description">{exercise.description}</p>}
                <div className="exercise-card-meta">
                  <span className="exercise-detail-chip exercise-format-chip">{exercise.format === "TIMER" ? t.byTimer : t.forReps}</span>
                  {exercise.withWeight && exercise.loadPercent === null && <span className="exercise-detail-chip exercise-format-chip">{t.weighted}</span>}
                  {hasTimer && (
                    <span className="exercise-detail-chip">
                      {exercise.workSeconds} × {exercise.restSeconds} × {exercise.cycles} × {exercise.sets} × {exercise.restBetweenSets}
                    </span>
                  )}
                  {exercise.format === "REPS" && (exercise.sets !== null || exercise.reps !== null) && (
                    <span className="exercise-detail-chip">
                      {exercise.sets !== null && exercise.reps !== null
                        ? `${exercise.sets} × ${exercise.reps}`
                        : exercise.sets !== null ? t.setsOnly(exercise.sets) : t.repsOnly(exercise.reps)}
                    </span>
                  )}
                  {exercise.repetitions && <span className="exercise-detail-chip">{exercise.repetitions}</span>}
                  {exercise.edgeSizeMm && <span className="exercise-detail-chip">{t.edge(exercise.edgeSizeMm)}</span>}
                  {exercise.restBetweenSets !== null && !exercise.workSeconds && <span className="exercise-detail-chip">{t.restBetweenSets(`${formatSeconds(exercise.restBetweenSets)}${exercise.restBetweenSetsMax !== null ? `–${formatSeconds(exercise.restBetweenSetsMax)}` : ""}`)}</span>}
                  {load && <span className="exercise-detail-chip exercise-load-chip">{load}</span>}
                  {exercise.footSupport && <span className="exercise-detail-chip">{exercise.footSupport}</span>}
                </div>
                {levelsOpenId === exercise.id ? (
                  <div className="level-editor">
                    <LevelToggles levels={levels} selected={exercise.levelIds ?? []} onChange={(levelIds) => void setExerciseLevels(exercise, levelIds)} />
                    <button type="button" className="level-done" onClick={() => setLevelsOpenId(null)}><Check size={11} aria-hidden="true" /> {dict.levels.done}</button>
                  </div>
                ) : (
                  <LevelChips levels={levels} selected={exercise.levelIds ?? []} />
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="exercise-empty">{activeLevel ? dict.levels.emptyInCatalog : t.emptyBlock}</div>
      )}

      {pendingDelete && (
        <div className="exercise-sheet-backdrop" onClick={() => !deleting && setPendingDelete(null)}>
          <div className="timer-delete-sheet exercise-delete-sheet" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="timer-sheet-handle" />
            <div className="timer-sheet-title">{t.confirmDelete(pendingDelete.name)}</div>
            <div className="timer-sheet-actions">
              <button type="button" className="timer-sheet-delete" disabled={deleting} onClick={() => void deleteExercise()}>
                {deleting ? t.deleting : tc.delete}
              </button>
              <button type="button" className="timer-sheet-cancel" disabled={deleting} onClick={() => setPendingDelete(null)}>{tc.cancel}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
