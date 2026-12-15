import type { Exercise } from "../exercises/service";
import type { Person } from "../groups/service";

export type WorkoutSummary = {
  id: string;
  name: string;
  /** ISO-строка, значима только дата (YYYY-MM-DD). */
  date: string | null;
  note: string | null;
  createdById: string;
  userId: string | null;
  groupId: string | null;
  group: { id: string; name: string } | null;
  user: Person | null;
  createdBy: Person;
  exerciseCount: number;
  canEdit: boolean;
};

export type TimerParams = {
  prepSeconds: number;
  workSeconds: number;
  restSeconds: number;
  cycles: number;
  sets: number;
  restBetweenSets: number;
};

/** Личная заметка: «12 декабря — 10 кг». API отдаёт только заметки текущего пользователя. */
export type WorkoutNote = {
  id: string;
  userId: string;
  date: string;
  /** Пустая строка, если записан только вес. */
  text: string;
  weightKg: number | null;
  createdAt: string;
  user: Person;
};

/** Задание для упражнения на повторы: подходы × повторения, минимальный вес. */
export type RepsTarget = {
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
};

export type WorkoutItem = {
  id: string;
  exerciseId: string;
  position: number;
  note: string | null;
  targetSets: number | null;
  targetReps: number | null;
  targetWeightKg: number | null;
  exercise: Exercise;
  notes: WorkoutNote[];
} & { [K in keyof TimerParams]: number | null };

export type Workout = WorkoutSummary & { exercises: WorkoutItem[] };

export type WorkoutTarget =
  | { type: "SELF" }
  | { type: "GROUP"; groupId: string }
  | { type: "USER"; userId: string };

export type WorkoutInput = {
  name: string;
  date: string | null;
  note: string | null;
  exercises: { id?: string; exerciseId: string; note: string | null; timer: TimerParams | null; target: RepsTarget | null }[];
};
