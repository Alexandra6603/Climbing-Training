import type { Exercise } from "../../api/exercises/service";
import { personName } from "../../api/groups/service";
import type { RepsTarget, TimerParams, WorkoutItem, WorkoutSummary, WorkoutTarget } from "../../api/workouts/types";
import { getT } from "../../i18n/dictionaries";
import { getLocale } from "../../i18n/language";

export const todayIso = () => new Date().toLocaleDateString("sv-SE");

export const dateOnly = (date: string | null) => (date ? date.slice(0, 10) : null);

export const formatWorkoutDate = (date: string | null) =>
  date
    ? new Date(date).toLocaleDateString(getLocale(), { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" })
    : getT().workouts.noDate;

export const exercisesLabel = (count: number) => getT().workouts.exercisesCount(count);

/** Короткая строка параметров упражнения: 3 × 5 или 7 × 3 × 6 × 2 × 180. */
export const exerciseParams = (exercise: Exercise) => {
  if (exercise.format === "TIMER" && exercise.workSeconds !== null) {
    return [exercise.workSeconds, exercise.restSeconds, exercise.cycles, exercise.sets, exercise.restBetweenSets]
      .map((value) => value ?? "—").join(" × ");
  }
  if (exercise.sets !== null && exercise.reps !== null) return `${exercise.sets} × ${exercise.reps}`;
  if (exercise.sets !== null) return getT().workouts.setsOnly(exercise.sets);
  if (exercise.reps !== null) return getT().workouts.repsOnly(exercise.reps);
  return exercise.repetitions;
};

/** Для кого тренировка — с точки зрения того, кто смотрит. */
export const workoutAudience = (workout: WorkoutSummary, viewerId: string) => {
  const t = getT().workouts;
  if (workout.group) return t.audienceGroup(workout.group.name);
  if (workout.userId === viewerId && workout.createdById === viewerId) return t.audiencePersonal;
  if (workout.userId === viewerId) return t.audienceFromCoach(personName(workout.createdBy));
  return workout.user ? t.audienceStudent(personName(workout.user)) : t.audiencePersonal;
};

/** Подпись поля берётся на текущем языке в момент обращения. */
const withLabel = <K extends string, E extends object = object>(key: K, labels: () => Record<K, string>, extra?: E) =>
  Object.defineProperty({ key, ...extra }, "label", { get: () => labels()[key], enumerable: true }) as { key: K; readonly label: string } & E;

const timerLabels = () => getT().workouts.timerField;
export const timerFields: { key: keyof TimerParams; readonly label: string; min: number }[] = [
  withLabel("prepSeconds", timerLabels, { min: 0 }),
  withLabel("workSeconds", timerLabels, { min: 1 }),
  withLabel("restSeconds", timerLabels, { min: 0 }),
  withLabel("cycles", timerLabels, { min: 1 }),
  withLabel("sets", timerLabels, { min: 1 }),
  withLabel("restBetweenSets", timerLabels, { min: 0 }),
];

/** Таймер упражнения тренировки, если он задан полностью. */
export const itemTimer = (item: WorkoutItem): TimerParams | null =>
  timerFields.every(({ key }) => item[key] !== null)
    ? Object.fromEntries(timerFields.map(({ key }) => [key, item[key]])) as TimerParams
    : null;

/** Работа × отдых × циклы × сеты, отдых между сетами. */
export const formatTimer = (timer: TimerParams) =>
  getT().workouts.timerSummary(timer.workSeconds, timer.restSeconds, timer.cycles, timer.sets, timer.restBetweenSets);

export const formatNoteDate = (date: string) =>
  new Date(date).toLocaleDateString(getLocale(), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const targetLabels = () => getT().workouts.targetField;
export const repsTargetFields: { key: keyof RepsTarget; readonly label: string; decimal?: boolean }[] = [
  withLabel("sets", targetLabels),
  withLabel("reps", targetLabels),
  withLabel("weightKg", targetLabels, { decimal: true }),
];

/** Задание упражнения на повторы: «3 × 8 · от 12,5 кг». null — если ничего не задано. */
export const formatRepsTarget = (item: Pick<WorkoutItem, "targetSets" | "targetReps" | "targetWeightKg">) => {
  const { targetSets: sets, targetReps: reps, targetWeightKg: weight } = item;
  const t = getT().workouts;
  const scheme = sets !== null && reps !== null ? `${sets} × ${reps}`
    : sets !== null ? t.setsCount(sets)
    : reps !== null ? t.repsCount(reps)
    : null;
  const load = weight !== null ? t.minWeight(weight.toLocaleString(getLocale())) : null;
  return [scheme, load].filter(Boolean).join(" · ") || null;
};

/** Значение <select>: SELF, GROUP:<id> или USER:<id>. */
export const parseTarget = (value: string): WorkoutTarget => {
  const [type, id] = value.split(":");
  if (type === "GROUP") return { type: "GROUP", groupId: id };
  if (type === "USER") return { type: "USER", userId: id };
  return { type: "SELF" };
};
