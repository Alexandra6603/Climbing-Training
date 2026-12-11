import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { errorMessage } from "../../api/api";
import { workoutsApi } from "../../api/workouts/service";
import type { WorkoutSummary } from "../../api/workouts/types";
import { useAuth } from "../auth/useAuth";
import { WorkoutCards } from "./WorkoutCards";

type Filter = "ALL" | "MINE" | "OTHERS";

export const WorkoutList = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isTrainer = user?.profileType === "TRAINER";
  const [workouts, setWorkouts] = useState<WorkoutSummary[]>([]);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    workoutsApi.list()
      .then(setWorkouts)
      .catch((loadError) => setError(errorMessage(loadError, "Не удалось загрузить тренировки.")))
      .finally(() => setLoading(false));
  }, []);

  const isPersonal = (workout: WorkoutSummary) => workout.userId === user?.id && workout.createdById === user?.id;
  const filters: { id: Filter; title: string }[] = [
    { id: "ALL", title: "Все" },
    { id: "MINE", title: "Мои" },
    { id: "OTHERS", title: isTrainer ? "Ученикам и группам" : "От тренера" },
  ];
  const visible = workouts.filter((workout) =>
    filter === "ALL" || (filter === "MINE" ? isPersonal(workout) : !isPersonal(workout)));

  return (
    <section className="exercise-library">
      <header className="exercise-library-header">
        <div>
          <p className="exercise-library-eyebrow">ПЛАН</p>
          <h1>Тренировки</h1>
          <p className="exercise-library-intro">
            {isTrainer ? "Планы для групп, отдельных учеников и для себя." : "Твои тренировки и то, что назначил тренер."}
          </p>
        </div>
        <button type="button" className="exercise-add-button" onClick={() => navigate("/workouts/new")}>
          <Plus size={16} aria-hidden="true" /> Новая тренировка
        </button>
      </header>

      <nav className="exercise-block-nav wk-filters" aria-label="Фильтр тренировок">
        {filters.map(({ id, title }) => (
          <button type="button" key={id} className={`exercise-block-tab${filter === id ? " is-active" : ""}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>
            <span>{title}</span>
          </button>
        ))}
      </nav>

      {loading ? <div className="exercise-empty">Загружаем тренировки…</div>
        : error ? <div className="exercise-empty" role="alert">{error}</div>
        : <WorkoutCards workouts={visible} empty={filter === "OTHERS" && !isTrainer ? "Тренер пока ничего не назначил." : "Тренировок пока нет."} />}
    </section>
  );
};
