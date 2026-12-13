import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { workoutsApi } from "../../api/workouts/service";
import type { WorkoutSummary } from "../../api/workouts/types";
import { useAuth } from "../auth/useAuth";
import { WorkoutCards } from "./WorkoutCards";
import { useT } from "../../i18n/useI18n";

type Filter = "ALL" | "MINE" | "OTHERS";

export const WorkoutList = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const t = useT().workouts;
  const isTrainer = user?.profileType === "TRAINER";
  const [workouts, setWorkouts] = useState<WorkoutSummary[]>([]);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    workoutsApi.list()
      .then(setWorkouts)
      .catch((loadError) => setError(errorMessage(loadError, t.loadListFailed)))
      .finally(() => setLoading(false));
  }, [t]);

  const isPersonal = (workout: WorkoutSummary) => workout.userId === user?.id && workout.createdById === user?.id;
  const filters: { id: Filter; title: string }[] = [
    { id: "ALL", title: t.filterAll },
    { id: "MINE", title: t.filterMine },
    { id: "OTHERS", title: isTrainer ? t.filterOthersTrainer : t.filterOthersClimber },
  ];
  const visible = workouts.filter((workout) =>
    filter === "ALL" || (filter === "MINE" ? isPersonal(workout) : !isPersonal(workout)));

  return (
    <section className="exercise-library">
      <header className="exercise-library-header">
        <div>
          <p className="exercise-library-eyebrow">{t.eyebrow}</p>
          <h1>{t.title}</h1>
          <p className="exercise-library-intro">
            {isTrainer ? t.introTrainer : t.introClimber}
          </p>
        </div>
        <button type="button" className="exercise-add-button" onClick={() => navigate("/workouts/new")}>
          <Plus size={16} aria-hidden="true" /> {t.newWorkout}
        </button>
      </header>

      <nav className="exercise-block-nav wk-filters" aria-label={t.filterLabel}>
        {filters.map(({ id, title }) => (
          <button type="button" key={id} className={`exercise-block-tab${filter === id ? " is-active" : ""}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>
            <span>{title}</span>
          </button>
        ))}
      </nav>

      {loading ? <div className="exercise-empty">{t.loadingList}</div>
        : error ? <div className="exercise-empty" role="alert">{error}</div>
        : <WorkoutCards workouts={visible} empty={filter === "OTHERS" && !isTrainer ? t.emptyFromCoach : t.empty} />}
    </section>
  );
};
