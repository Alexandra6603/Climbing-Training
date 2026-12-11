import { useEffect, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { exercisesApi, type Exercise } from "../../api/exercises/service";
import { errorMessage } from "../../api/api";
import { exerciseGroups as groups, findExerciseGroup } from "./exerciseGroups";
import { standardsApi } from "../../api/standards/service";
import type { StandardsAttempt } from "../../api/standards/types";

const formatSeconds = (seconds: number) => `${seconds} сек`;
const formatWeight = (value: number) => `${value.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} кг`;

const latestCompletedAttempt = (attempts: StandardsAttempt[]) => attempts
  .filter(({ status }) => status === "completed")
  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];

export const ExerciseCatalog = () => {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [attempt, setAttempt] = useState<StandardsAttempt | undefined>();
  const [query, setQuery] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Exercise | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    exercisesApi.list("ALL")
      .then(setExercises)
      .catch(() => setError("Не удалось загрузить упражнения. Попробуйте обновить страницу."))
      .finally(() => setLoading(false));
    standardsApi.getStandardsAttempts()
      .then((attempts) => setAttempt(latestCompletedAttempt(attempts)))
      .catch(() => setAttempt(undefined));
  }, []);

  const activeGroup = findExerciseGroup(searchParams.get("group"));
  const selectGroup = (groupId: string) => setSearchParams({ group: groupId }, { replace: true });

  const deleteExercise = async () => {
    if (!pendingDelete) return;
    try {
      setDeleting(true);
      await exercisesApi.delete(pendingDelete.id);
      setExercises((current) => current.filter(({ id }) => id !== pendingDelete.id));
    } catch (deleteError) {
      setError(errorMessage(deleteError, "Не удалось удалить упражнение. Попробуйте ещё раз."));
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };
  const ActiveIcon = activeGroup.icon;
  const filteredExercises = exercises.filter((exercise) => exercise.category === activeGroup.id).filter((exercise) =>
    `${exercise.name} ${exercise.description ?? ""}`.toLocaleLowerCase("ru").includes(query.trim().toLocaleLowerCase("ru")),
  );

  const formatLoad = (exercise: Exercise) => {
    if (exercise.loadPercent === null) return null;
    const left = exercise.loadStandardLeft ? attempt?.values[exercise.loadStandardLeft] : undefined;
    const right = exercise.loadStandardRight ? attempt?.values[exercise.loadStandardRight] : undefined;
    const value = (standard: number | string | undefined) => standard === undefined
      ? null
      : formatWeight(Number(standard) * exercise.loadPercent! / 100);

    return `${exercise.loadPercent}% от норматива${left !== undefined || right !== undefined
      ? ` · левая ${value(left) ?? "—"} / правая ${value(right) ?? "—"}`
      : " · внесите норматив в разделе «Нормативы»"}`;
  };

  return (
    <section className="exercise-library">
      <header className="exercise-library-header">
        <div>
          <p className="exercise-library-eyebrow">СПРАВОЧНИК</p>
          <h1>Упражнения</h1>
          <p className="exercise-library-intro">Висы, кампус и общая физическая подготовка.</p>
        </div>
        <div className="exercise-library-count"><strong>{exercises.length}</strong><span>упражнений</span></div>
      </header>

      <nav className="exercise-block-nav" aria-label="Группы упражнений">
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
            <small>{exercises.filter((exercise) => exercise.category === id).length}</small>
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
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти упражнение" />
          <span>{filteredExercises.length}</span>
        </label>
        <button type="button" className="exercise-add-button" onClick={() => navigate(`/exercises/add?group=${activeGroup.id}`)}>
          <Plus size={16} aria-hidden="true" /> Добавить упражнение
        </button>
      </div>

      {loading ? <div className="exercise-empty">Загружаем упражнения…</div> : error ? (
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
                  {own && <span className="exercise-own-badge">Моё</span>}
                  {own && (
                    <div className="exercise-card-actions">
                      <button type="button" className="timer-icon-button" aria-label={`Редактировать «${exercise.name}»`} onClick={() => navigate(`/exercises/edit/${exercise.id}`)}>
                        <Pencil size={15} />
                      </button>
                      <button type="button" className="timer-icon-button" aria-label={`Удалить «${exercise.name}»`} onClick={() => setPendingDelete(exercise)}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </div>
                {exercise.description && <p className="exercise-card-description">{exercise.description}</p>}
                <div className="exercise-card-meta">
                  <span className="exercise-detail-chip exercise-format-chip">{exercise.format === "TIMER" ? "По таймеру" : "На повторы"}</span>
                  {exercise.withWeight && exercise.loadPercent === null && <span className="exercise-detail-chip exercise-format-chip">С отягощением</span>}
                  {hasTimer && (
                    <span className="exercise-detail-chip">
                      {exercise.workSeconds} × {exercise.restSeconds} × {exercise.cycles} × {exercise.sets} × {exercise.restBetweenSets}
                    </span>
                  )}
                  {exercise.format === "REPS" && (exercise.sets !== null || exercise.reps !== null) && (
                    <span className="exercise-detail-chip">
                      {exercise.sets !== null && exercise.reps !== null
                        ? `${exercise.sets} × ${exercise.reps}`
                        : exercise.sets !== null ? `Подходов: ${exercise.sets}` : `Повторений: ${exercise.reps}`}
                    </span>
                  )}
                  {exercise.repetitions && <span className="exercise-detail-chip">{exercise.repetitions}</span>}
                  {exercise.edgeSizeMm && <span className="exercise-detail-chip">Зацеп: {exercise.edgeSizeMm} мм</span>}
                  {exercise.restBetweenSets !== null && !exercise.workSeconds && <span className="exercise-detail-chip">Отдых между сетами: {formatSeconds(exercise.restBetweenSets)}{exercise.restBetweenSetsMax !== null ? `–${formatSeconds(exercise.restBetweenSetsMax)}` : ""}</span>}
                  {load && <span className="exercise-detail-chip exercise-load-chip">{load}</span>}
                  {exercise.footSupport && <span className="exercise-detail-chip">{exercise.footSupport}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="exercise-empty">В этом блоке ничего не найдено.</div>
      )}

      {pendingDelete && (
        <div className="exercise-sheet-backdrop" onClick={() => !deleting && setPendingDelete(null)}>
          <div className="timer-delete-sheet exercise-delete-sheet" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="timer-sheet-handle" />
            <div className="timer-sheet-title">Удалить «{pendingDelete.name}»?</div>
            <div className="timer-sheet-actions">
              <button type="button" className="timer-sheet-delete" disabled={deleting} onClick={() => void deleteExercise()}>
                {deleting ? "Удаляем…" : "Удалить"}
              </button>
              <button type="button" className="timer-sheet-cancel" disabled={deleting} onClick={() => setPendingDelete(null)}>Отмена</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
