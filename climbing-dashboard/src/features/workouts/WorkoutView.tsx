import { useEffect, useState } from "react";
import { ArrowLeft, Copy, Pencil, Play, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { workoutsApi } from "../../api/workouts/service";
import type { Workout, WorkoutNote } from "../../api/workouts/types";
import { ItemNotes } from "./ItemNotes";
import { WorkoutCopy } from "./WorkoutCopy";
import { useAuth } from "../auth/useAuth";
import { exerciseParams, exercisesLabel, formatRepsTarget, formatTimer, formatWorkoutDate, itemTimer, workoutAudience } from "./workoutFormat";
import { useT } from "../../i18n/useI18n";

export const WorkoutView = () => {
  const { id = "" } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const t = useT().workouts;
  const tc = useT().common;
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [error, setError] = useState("");
  const [copying, setCopying] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    workoutsApi.get(id)
      .then(setWorkout)
      .catch((loadError) => setError(errorMessage(loadError, t.loadFailed)));
  }, [id, t]);

  const remove = async () => {
    if (!workout || !window.confirm(t.confirmDelete(workout.name))) return;
    try {
      await workoutsApi.delete(workout.id);
      navigate("/workouts", { replace: true });
    } catch (deleteError) {
      setError(errorMessage(deleteError, t.deleteFailed));
    }
  };

  const setNotes = (itemId: string, notes: WorkoutNote[]) => setWorkout((current) => current && {
    ...current,
    exercises: current.exercises.map((item) => (item.id === itemId ? { ...item, notes } : item)),
  });

  const back = <button type="button" className="timer-form-back" onClick={() => navigate(-1)}><ArrowLeft size={16} /> {tc.back}</button>;
  if (!workout) {
    return <section className="exercise-library">{back}{error ? <p className="timer-form-error" role="alert">{error}</p> : <div className="exercise-empty">{tc.loading}</div>}</section>;
  }

  return (
    <section className="exercise-library">
      {back}
      <header className="exercise-library-header">
        <div>
          <p className="exercise-library-eyebrow">{workoutAudience(workout, user?.id ?? "").toUpperCase()}</p>
          <h1>{workout.name}</h1>
          <p className="exercise-library-intro">{formatWorkoutDate(workout.date)} · {exercisesLabel(workout.exerciseCount)}</p>
        </div>
        {workout.canEdit && (
          <div className="wk-actions">
            <button type="button" className="timer-icon-button wk-icon-text-button" onClick={() => { setCopying(true); setNotice(""); }}><Copy size={14} /> {t.copy}</button>
            <button type="button" className="timer-icon-button" aria-label={tc.edit} onClick={() => navigate(`/workouts/${workout.id}/edit`)}><Pencil size={15} /></button>
            <button type="button" className="timer-icon-button" aria-label={tc.delete} onClick={() => void remove()}><Trash2 size={15} /></button>
          </div>
        )}
      </header>

      {error && <p className="timer-form-error" role="alert">{error}</p>}
      {notice && <p className="wk-notice" role="status">{notice}</p>}
      {copying && (
        <WorkoutCopy workout={workout} onClose={() => setCopying(false)} onCopied={(count) => { setCopying(false); setNotice(t.copied(count)); }} />
      )}
      {workout.note && <div className="wk-panel"><p className="wk-panel-title">{t.note}</p><p className="wk-note">{workout.note}</p></div>}

      {workout.exercises.length ? (
        <ol className="exercise-list exercise-list-catalog">
          {workout.exercises.map((item, index) => {
            const timer = itemTimer(item);
            // Задание тренера важнее подходов из каталога; если его нет — показываем параметры упражнения.
            const params = item.exercise.format === "TIMER" ? null : formatRepsTarget(item) ?? exerciseParams(item.exercise);
            return (
              <li className="exercise-card" key={item.id}>
                <div className="exercise-card-header">
                  <span className="exercise-item-number">{String(index + 1).padStart(2, "0")}</span>
                  <h3>{item.exercise.name}</h3>
                  {timer && (
                    <div className="exercise-card-actions">
                      <button type="button" className="exercise-add-button wk-timer-start" onClick={() => navigate(`/workouts/${workout.id}/timer/${item.id}`)}>
                        <Play size={14} /> {t.timer}
                      </button>
                    </div>
                  )}
                </div>
                {item.note && <p className="exercise-card-description wk-item-note">{item.note}</p>}
                {item.exercise.description && <p className="exercise-card-description">{item.exercise.description}</p>}
                <div className="exercise-card-meta">
                  <span className="exercise-detail-chip exercise-format-chip">{item.exercise.format === "TIMER" ? t.byTimer : t.forReps}</span>
                  {timer && <span className="exercise-detail-chip exercise-load-chip">{formatTimer(timer)}</span>}
                  {params && <span className="exercise-detail-chip exercise-load-chip">{params}</span>}
                  {item.exercise.withWeight && <span className="exercise-detail-chip">{t.weighted}</span>}
                </div>
                <ItemNotes workoutId={workout.id} itemId={item.id} withWeight={item.exercise.withWeight} notes={item.notes} onChange={(notes) => setNotes(item.id, notes)} />
              </li>
            );
          })}
        </ol>
      ) : <div className="exercise-empty">{t.noExercises}</div>}
    </section>
  );
};
