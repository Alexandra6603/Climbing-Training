import { useEffect, useState } from "react";
import { Hand, Search } from "lucide-react";
import { exercisesApi, type Exercise } from "../../api/exercises/service";
import { standardsApi } from "../../api/standards/service";
import type { StandardsAttempt } from "../../api/standards/types";

const formatSeconds = (seconds: number) => `${seconds} сек`;
const formatWeight = (value: number) => `${value.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} кг`;

const latestCompletedAttempt = (attempts: StandardsAttempt[]) => attempts
  .filter(({ status }) => status === "completed")
  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];

export const Workouts = () => {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [attempt, setAttempt] = useState<StandardsAttempt | undefined>();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    exercisesApi.list()
      .then(setExercises)
      .catch(() => setError("Не удалось загрузить упражнения. Попробуйте обновить страницу."))
      .finally(() => setLoading(false));
    standardsApi.getStandardsAttempts()
      .then((attempts) => setAttempt(latestCompletedAttempt(attempts)))
      .catch(() => setAttempt(undefined));
  }, []);

  const filteredExercises = exercises.filter((exercise) =>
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
          <p className="exercise-library-eyebrow">ТРЕНИРОВКИ · СПРАВОЧНИК</p>
          <h1>Упражнения</h1>
          <p className="exercise-library-intro">Висы и работа на кампусборде.</p>
        </div>
        <div className="exercise-library-count"><strong>{exercises.length}</strong><span>упражнений</span></div>
      </header>

      <div className="exercise-block-heading exercise-block-heading-top">
        <div className="exercise-block-icon"><Hand size={20} /></div>
        <div><h2>Висы · кампус</h2><p>Пальцевая сила и специальные упражнения на кампусборде.</p></div>
      </div>

      <label className="exercise-search">
        <Search size={17} aria-hidden="true" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти упражнение" />
        <span>{filteredExercises.length}</span>
      </label>

      {loading ? <div className="exercise-empty">Загружаем упражнения…</div> : error ? (
        <div className="exercise-empty" role="alert">{error}</div>
      ) : filteredExercises.length ? (
        <ul className="exercise-list exercise-list-catalog">
          {filteredExercises.map((exercise, index) => {
            const load = formatLoad(exercise);
            return (
              <li className="exercise-card" key={exercise.id}>
                <div className="exercise-card-header">
                  <span className="exercise-item-number">{String(index + 1).padStart(2, "0")}</span>
                  <h3>{exercise.name}</h3>
                </div>
                {exercise.description && <p className="exercise-card-description">{exercise.description}</p>}
                <div className="exercise-card-meta">
                  {exercise.workSeconds !== null && exercise.restSeconds !== null && exercise.cycles !== null && exercise.sets !== null && exercise.restBetweenSets !== null && (
                    <span className="exercise-detail-chip">
                      {exercise.workSeconds} × {exercise.restSeconds} × {exercise.cycles} × {exercise.sets} × {exercise.restBetweenSets}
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
    </section>
  );
};
