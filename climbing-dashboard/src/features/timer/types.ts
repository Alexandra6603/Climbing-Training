import { getT } from "../../i18n/dictionaries";

export type TimerConfig = {
  prep: number;
  work: number;
  rest: number;
  cycles: number;
  sets: number;
  restBetweenSets: number;
  name?: string;
  id: string;
};

export type TimerPhase =
  | "idle"
  | "prep"
  | "work"
  | "rest"
  | "restBetweenSets"
  | "finished";

export type TimerStatus = {
  phase: TimerPhase;
  isPaused: boolean;
};

export const getTimerStatusLabel = ({ phase, isPaused }: TimerStatus) => {
  const t = getT().timer;
  if (isPaused) return t.paused;
  return t.phase[phase];
};