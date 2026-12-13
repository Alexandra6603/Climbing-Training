import { afterEach, describe, expect, it } from "vitest";
import { setCurrentLanguage } from "../../i18n/language";
import type { Exercise } from "../../api/exercises/service";
import type { Person } from "../../api/groups/service";
import type { WorkoutItem, WorkoutSummary } from "../../api/workouts/types";
import { pluralize } from "../../utils/pluralize";
import {
  dateOnly,
  exerciseParams,
  exercisesLabel,
  formatRepsTarget,
  formatTimer,
  formatWorkoutDate,
  itemTimer,
  timerFields,
  workoutAudience,
} from "./workoutFormat";

const exercise = (overrides: Partial<Exercise>) =>
  ({
    format: "REPS",
    workSeconds: null,
    restSeconds: null,
    cycles: null,
    sets: null,
    reps: null,
    restBetweenSets: null,
    repetitions: null,
    ...overrides,
  }) as Exercise;

const person = (id: string, firstName: string, lastName: string | null = null) =>
  ({ id, firstName, lastName }) as Person;

const timer = { prepSeconds: 5, workSeconds: 7, restSeconds: 3, cycles: 6, sets: 3, restBetweenSets: 180 };

describe("pluralize", () => {
  const forms: [string, string, string] = ["упражнение", "упражнения", "упражнений"];

  it.each([
    [1, "упражнение"],
    [2, "упражнения"],
    [5, "упражнений"],
    [11, "упражнений"],
    [12, "упражнений"],
    [14, "упражнений"],
    [21, "упражнение"],
    [22, "упражнения"],
    [0, "упражнений"],
    [111, "упражнений"],
  ])("%i — %s", (count, expected) => {
    expect(pluralize(count, forms)).toBe(expected);
  });

  it("exercisesLabel добавляет число", () => {
    expect(exercisesLabel(3)).toBe("3 упражнения");
  });
});

describe("exerciseParams", () => {
  it("упражнение с таймером: все параметры, пропуски — прочерком", () => {
    expect(exerciseParams(exercise({ format: "TIMER", workSeconds: 7, restSeconds: 3, cycles: 6, sets: 2, restBetweenSets: 180 })))
      .toBe("7 × 3 × 6 × 2 × 180");
    expect(exerciseParams(exercise({ format: "TIMER", workSeconds: 10 }))).toBe("10 × — × — × — × —");
  });

  it("подходы и повторения", () => {
    expect(exerciseParams(exercise({ sets: 3, reps: 5 }))).toBe("3 × 5");
    expect(exerciseParams(exercise({ sets: 3 }))).toBe("Подходов: 3");
    expect(exerciseParams(exercise({ reps: 5 }))).toBe("Повторений: 5");
  });

  it("без чисел — текстовое описание", () => {
    expect(exerciseParams(exercise({ repetitions: "до отказа" }))).toBe("до отказа");
  });
});

describe("workoutAudience", () => {
  const coach = person("coach", "Анна", "Петрова");
  const me = person("me", "Саша");
  const student = person("student", "Петя");

  const workout = (overrides: Partial<WorkoutSummary>) =>
    ({ group: null, userId: me.id, user: me, createdById: me.id, createdBy: me, ...overrides }) as WorkoutSummary;

  it("групповая", () => {
    expect(workoutAudience(workout({ group: { id: "g", name: "Боулдер" }, userId: null }), me.id)).toBe("Группа «Боулдер»");
  });

  it("своя личная", () => {
    expect(workoutAudience(workout({}), me.id)).toBe("Личная");
  });

  it("ученик видит, от какого тренера", () => {
    expect(workoutAudience(workout({ createdById: coach.id, createdBy: coach }), me.id)).toBe("От тренера: Анна Петрова");
  });

  it("тренер видит, какому ученику", () => {
    expect(workoutAudience(workout({ userId: student.id, user: student, createdById: coach.id, createdBy: coach }), coach.id))
      .toBe("Ученик: Петя");
  });
});

describe("таймер упражнения тренировки", () => {
  const item = (overrides: Partial<WorkoutItem>) =>
    ({ prepSeconds: null, workSeconds: null, restSeconds: null, cycles: null, sets: null, restBetweenSets: null, ...overrides }) as WorkoutItem;

  it("возвращает параметры, только если заданы все", () => {
    expect(itemTimer(item(timer))).toEqual(timer);
    expect(itemTimer(item({ ...timer, sets: null }))).toBeNull();
    expect(itemTimer(item({}))).toBeNull();
  });

  it("ноль — это заданное значение, а не пропуск", () => {
    expect(itemTimer(item({ ...timer, prepSeconds: 0, restSeconds: 0 }))).toEqual({ ...timer, prepSeconds: 0, restSeconds: 0 });
  });

  it("formatTimer", () => {
    expect(formatTimer(timer)).toBe("7/3 сек × 6 × 3 сет. · отдых 180 сек");
  });
});

describe("даты", () => {
  it("dateOnly отрезает время", () => {
    expect(dateOnly("2026-12-11T00:00:00.000Z")).toBe("2026-12-11");
    expect(dateOnly(null)).toBeNull();
  });

  it("formatWorkoutDate не сдвигает дату из-за часового пояса", () => {
    expect(formatWorkoutDate("2026-12-11T00:00:00.000Z")).toContain("11 декабря");
    expect(formatWorkoutDate(null)).toBe("Без даты");
  });
});

describe("английский интерфейс", () => {
  afterEach(() => setCurrentLanguage("ru"));

  it("подписи, даты и числа переключаются вместе с языком", () => {
    setCurrentLanguage("en");
    expect(exercisesLabel(1)).toBe("1 exercise");
    expect(exercisesLabel(3)).toBe("3 exercises");
    expect(formatTimer(timer)).toBe("7/3 s × 6 × 3 sets · rest 180 s");
    expect(formatWorkoutDate("2026-12-11T00:00:00.000Z")).toContain("11 December");
    expect(formatWorkoutDate(null)).toBe("No date");
    expect(formatRepsTarget({ targetSets: null, targetReps: 1, targetWeightKg: 12.5 })).toBe("1 rep · from 12.5 kg");
    expect(timerFields[0].label).toBe("Prep, s");
  });

  it("подписи полей берутся на языке в момент обращения", () => {
    expect(timerFields[0].label).toBe("Подготовка, сек");
    setCurrentLanguage("en");
    expect(timerFields[0].label).toBe("Prep, s");
  });
});
