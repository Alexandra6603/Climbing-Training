import { api } from "../api";
import { localizeExercise } from "../../i18n/localizeData";

export type ExerciseFormat = "REPS" | "TIMER";

export type Exercise = {
  id: string;
  category: string;
  name: string;
  description: string | null;
  format: ExerciseFormat;
  withWeight: boolean;
  reps: number | null;
  userId: string | null;
  workSeconds: number | null;
  restSeconds: number | null;
  cycles: number | null;
  sets: number | null;
  restBetweenSets: number | null;
  restBetweenSetsMax: number | null;
  repetitions: string | null;
  loadPercent: number | null;
  loadStandardLeft: string | null;
  loadStandardRight: string | null;
  edgeSizeMm: string | null;
  footSupport: string | null;
  /** Уровни тренера, для которых отмечено упражнение; у не-тренеров пусто. Нет в упражнениях внутри тренировки. */
  levelIds?: string[];
};

export type ExerciseInput = Pick<
  Exercise,
  "name" | "category" | "description" | "format" | "withWeight" | "sets" | "reps"
  | "workSeconds" | "restSeconds" | "cycles" | "restBetweenSets"
>;

const exercisePath = (exerciseId: string) => `/exercises/${encodeURIComponent(exerciseId)}`;

export const exercisesApi = {
  async list(category = "FINGERS_CAMPUS"): Promise<Exercise[]> {
    const { data } = await api.get<Exercise[]>("/exercises", { params: { category } });
    return data.map(localizeExercise);
  },

  async get(exerciseId: string): Promise<Exercise> {
    const { data } = await api.get<Exercise>(exercisePath(exerciseId));
    return localizeExercise(data);
  },

  async create(exercise: ExerciseInput): Promise<Exercise> {
    const { data } = await api.post<Exercise>("/exercises", exercise);
    return data;
  },

  async update(exerciseId: string, exercise: ExerciseInput): Promise<Exercise> {
    const { data } = await api.put<Exercise>(exercisePath(exerciseId), exercise);
    return data;
  },

  async delete(exerciseId: string): Promise<void> {
    await api.delete(exercisePath(exerciseId));
  },
};
