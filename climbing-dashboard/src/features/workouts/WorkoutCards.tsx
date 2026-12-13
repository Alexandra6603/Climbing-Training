import { CalendarDays, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { WorkoutSummary } from "../../api/workouts/types";
import { useAuth } from "../auth/useAuth";
import { dateOnly, exercisesLabel, formatWorkoutDate, todayIso, workoutAudience } from "./workoutFormat";
import { getT } from "../../i18n/dictionaries";

/** Делит тренировки на предстоящие (ближайшие сверху), без даты и прошедшие (свежие сверху). */
const sections = (workouts: WorkoutSummary[]) => {
  const today = todayIso();
  const upcoming = workouts.filter(({ date }) => date && dateOnly(date)! >= today)
    .sort((a, b) => a.date!.localeCompare(b.date!));
  const undated = workouts.filter(({ date }) => !date);
  const past = workouts.filter(({ date }) => date && dateOnly(date)! < today)
    .sort((a, b) => b.date!.localeCompare(a.date!));
  const t = getT().workouts;
  return [
    { title: t.upcoming, items: upcoming },
    { title: t.noDate, items: undated },
    { title: t.past, items: past },
  ].filter(({ items }) => items.length);
};

export const WorkoutCards = ({ workouts, empty }: { workouts: WorkoutSummary[]; empty: string }) => {
  const { user } = useAuth();
  if (!workouts.length) return <div className="exercise-empty">{empty}</div>;

  return sections(workouts).map(({ title, items }) => (
    <div key={title}>
      <h2 className="wk-section-title">{title}</h2>
      <ul className="wk-list">
        {items.map((workout) => {
          const fromCoach = workout.createdById !== user?.id;
          return (
            <li key={workout.id}>
              <Link className={`wk-card wk-card-link${fromCoach ? " is-coach" : ""}`} to={`/workouts/${workout.id}`}>
                <span className="wk-card-icon"><CalendarDays size={18} /></span>
                <span className="wk-card-body">
                  <strong>{workout.name}</strong>
                  <small>{formatWorkoutDate(workout.date)} · {exercisesLabel(workout.exerciseCount)}</small>
                </span>
                <span className="exercise-own-badge wk-audience">{workoutAudience(workout, user?.id ?? "")}</span>
                <ChevronRight size={18} className="wk-card-arrow" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  ));
};
