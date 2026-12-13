import type { Exercise } from "../../api/exercises/service";
import { personName } from "../../api/groups/service";
import type { RepsTarget, TimerParams, WorkoutItem, WorkoutSummary } from "../../api/workouts/types";
import { pluralize } from "../../utils/pluralize";

export const todayIso = () => new Date().toLocaleDateString("sv-SE");

export const dateOnly = (date: string | null) => (date ? date.slice(0, 10) : null);

export const formatWorkoutDate = (date: string | null) =>
  date
    ? new Date(date).toLocaleDateString("ru-RU", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" })
    : "Без даты";

export const exercisesLabel = (count: number) =>
  `${count} ${pluralize(count, ["упражнение", "упражнения", "упражнений"])}`;

/** Короткая строка параметров упражнения: 3 × 5 или 7 × 3 × 6 × 2 × 180. */
export const exerciseParams = (exercise: Exercise) => {
  if (exercise.format === "TIMER" && exercise.workSeconds !== null) {
    return [exercise.workSeconds, exercise.restSeconds, exercise.cycles, exercise.sets, exercise.restBetweenSets]
      .map((value) => value ?? "—").join(" × ");
  }
  if (exercise.sets !== null && exercise.reps !== null) return `${exercise.sets} × ${exercise.reps}`;
  if (exercise.sets !== null) return `Подходов: ${exercise.sets}`;
  if (exercise.reps !== null) return `Повторений: ${exercise.reps}`;
  return exercise.repetitions;
};

/** Для кого тренировка — с точки зрения того, кто смотрит. */
export const workoutAudience = (workout: WorkoutSummary, viewerId: string) => {
  if (workout.group) return `Группа «${workout.group.name}»`;
  if (workout.userId === viewerId && workout.createdById === viewerId) return "Личная";
  if (workout.userId === viewerId) return `От тренера: ${personName(workout.createdBy)}`;
  return workout.user ? `Ученик: ${personName(workout.user)}` : "Личная";
};

export const timerFields: { key: keyof TimerParams; label: string; min: number }[] = [
  { key: "prepSeconds", label: "Подготовка, сек", min: 0 },
  { key: "workSeconds", label: "Работа, сек", min: 1 },
  { key: "restSeconds", label: "Отдых, сек", min: 0 },
  { key: "cycles", label: "Циклов в сете", min: 1 },
  { key: "sets", label: "Сетов", min: 1 },
  { key: "restBetweenSets", label: "Отдых между сетами, сек", min: 0 },
];

/** Таймер упражнения тренировки, если он задан полностью. */
export const itemTimer = (item: WorkoutItem): TimerParams | null =>
  timerFields.every(({ key }) => item[key] !== null)
    ? Object.fromEntries(timerFields.map(({ key }) => [key, item[key]])) as TimerParams
    : null;

/** Работа × отдых × циклы × сеты, отдых между сетами. */
export const formatTimer = (timer: TimerParams) =>
  `${timer.workSeconds}/${timer.restSeconds} сек × ${timer.cycles} × ${timer.sets} сет. · отдых ${timer.restBetweenSets} сек`;

export const formatNoteDate = (date: string) =>
  new Date(date).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const repsTargetFields: { key: keyof RepsTarget; label: string; decimal?: boolean }[] = [
  { key: "sets", label: "Подходы" },
  { key: "reps", label: "Повторения" },
  { key: "weightKg", label: "Мин. вес, кг", decimal: true },
];

/** Задание упражнения на повторы: «3 × 8 · от 12,5 кг». null — если ничего не задано. */
export const formatRepsTarget = (item: Pick<WorkoutItem, "targetSets" | "targetReps" | "targetWeightKg">) => {
  const { targetSets: sets, targetReps: reps, targetWeightKg: weight } = item;
  const scheme = sets !== null && reps !== null ? `${sets} × ${reps}`
    : sets !== null ? `${sets} ${pluralize(sets, ["подход", "подхода", "подходов"])}`
    : reps !== null ? `${reps} ${pluralize(reps, ["повторение", "повторения", "повторений"])}`
    : null;
  const load = weight !== null ? `от ${weight.toLocaleString("ru-RU")} кг` : null;
  return [scheme, load].filter(Boolean).join(" · ") || null;
};
