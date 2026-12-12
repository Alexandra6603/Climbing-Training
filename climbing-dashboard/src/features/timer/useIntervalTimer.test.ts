import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useIntervalTimer } from "./useIntervalTimer";
import { getTimerStatusLabel, type TimerConfig } from "./types";

const config = (overrides: Partial<TimerConfig> = {}): TimerConfig => ({
  id: "timer-1",
  prep: 2,
  work: 3,
  rest: 1,
  cycles: 2,
  sets: 2,
  restBetweenSets: 4,
  ...overrides,
});

const setup = (overrides?: Partial<TimerConfig>) => renderHook(() => useIntervalTimer(config(overrides)));

type Timer = ReturnType<typeof setup>["result"];

/** Секунда работы таймера: тик интервала и переход фазы, который хук откладывает через setTimeout(0). */
const tick = (seconds = 1) => {
  for (let i = 0; i < seconds; i++) {
    act(() => vi.advanceTimersByTime(1000));
    act(() => vi.advanceTimersByTime(0));
  }
};

const snapshot = ({ current }: Timer) =>
  `${current.phase} ${current.timeLeft}s c${current.currentCycle} s${current.currentSet}`;

/** Записывает состояние после старта и после каждой секунды, пока таймер не закончится. */
const runToEnd = (result: Timer, limit = 100) => {
  const states = [snapshot(result)];
  for (let i = 0; i < limit && result.current.phase !== "finished"; i++) {
    tick();
    states.push(snapshot(result));
  }
  return states;
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useIntervalTimer", () => {
  it("до старта стоит на месте", () => {
    const { result } = setup();
    tick(5);
    expect(snapshot(result)).toBe("idle 2s c1 s1");
  });

  it("проходит все фазы в правильном порядке", () => {
    const { result } = setup();
    act(() => result.current.start());

    const states = runToEnd(result);
    // Схлопываем посекундные состояния до последовательности фаз.
    const phases = states
      .map((state) => state.replace(/ \d+s/, ""))
      .filter((state, i, all) => state !== all[i - 1]);

    expect(phases).toEqual([
      "prep c1 s1",
      "work c1 s1",
      "rest c1 s1",
      "work c2 s1",
      "restBetweenSets c2 s1",
      "work c1 s2",
      "rest c1 s2",
      "work c2 s2",
      "finished c2 s2",
    ]);
  });

  it("каждая фаза длится столько секунд, сколько задано", () => {
    const { result } = setup();
    act(() => result.current.start());
    // 2 подготовка + (3 + 1 + 3) + 4 между сетами + (3 + 1 + 3)
    expect(runToEnd(result)).toHaveLength(20 + 1);
  });

  it("отсчёт идёт по секундам", () => {
    const { result } = setup();
    act(() => result.current.start());
    tick(2);
    expect(snapshot(result)).toBe("work 3s c1 s1");
    tick();
    expect(snapshot(result)).toBe("work 2s c1 s1");
    tick();
    expect(snapshot(result)).toBe("work 1s c1 s1");
  });

  it("без подготовки сразу начинает работу", () => {
    const { result } = setup({ prep: 0 });
    act(() => result.current.start());
    expect(snapshot(result)).toBe("work 3s c1 s1");
  });

  it("без отдыха пропускает фазы отдыха", () => {
    const { result } = setup({ prep: 0, rest: 0, restBetweenSets: 0 });
    act(() => result.current.start());
    const phases = new Set(runToEnd(result).map((state) => state.split(" ")[0]));
    expect([...phases]).toEqual(["work", "finished"]);
    expect(snapshot(result)).toBe("finished 0s c2 s2");
  });

  it("с одним циклом и одним сетом заканчивается после первой работы", () => {
    const { result } = setup({ prep: 0, cycles: 1, sets: 1 });
    act(() => result.current.start());
    expect(runToEnd(result)).toHaveLength(3 + 1);
  });

  it("некорректные циклы и сеты считаются за один", () => {
    const { result } = setup({ prep: 0, cycles: 0, sets: -1 });
    act(() => result.current.start());
    expect(runToEnd(result)).toHaveLength(3 + 1);
  });

  it("пауза останавливает отсчёт, продолжение — возобновляет", () => {
    const { result } = setup();
    act(() => result.current.start());
    tick(3);
    expect(snapshot(result)).toBe("work 2s c1 s1");

    act(() => result.current.pause());
    tick(10);
    expect(result.current.isPaused).toBe(true);
    expect(snapshot(result)).toBe("work 2s c1 s1");

    act(() => result.current.resume());
    tick();
    expect(snapshot(result)).toBe("work 1s c1 s1");
  });

  it("пауза до старта ничего не делает", () => {
    const { result } = setup();
    act(() => result.current.pause());
    expect(result.current.isPaused).toBe(false);
  });

  it("сброс возвращает в исходное состояние и останавливает отсчёт", () => {
    const { result } = setup();
    act(() => result.current.start());
    tick(9);
    act(() => result.current.pause());
    act(() => result.current.reset());
    expect(snapshot(result)).toBe("idle 2s c1 s1");
    expect(result.current.isPaused).toBe(false);
    tick(5);
    expect(snapshot(result)).toBe("idle 2s c1 s1");
  });

  it("повторный старт после завершения начинает заново", () => {
    const { result } = setup({ prep: 0, cycles: 1, sets: 1 });
    act(() => result.current.start());
    runToEnd(result);
    act(() => result.current.start());
    expect(snapshot(result)).toBe("work 3s c1 s1");
  });
});

describe("getTimerStatusLabel", () => {
  it("пауза важнее фазы", () => {
    expect(getTimerStatusLabel({ phase: "work", isPaused: true })).toBe("Пауза");
    expect(getTimerStatusLabel({ phase: "restBetweenSets", isPaused: false })).toBe("Отдых между сетами");
  });
});
