import { getT } from "../../i18n/dictionaries";

type GroupId = "FINGERS_CAMPUS" | "UPPER" | "BACK" | "CORE" | "LOWER" | "SFP";
export type ExerciseGroup = { id: GroupId; readonly title: string; readonly description: string };

/** Название и описание берутся на текущем языке в момент обращения. */
const group = (id: GroupId): ExerciseGroup => ({
  id,
  get title() { return getT().exerciseGroups[id].title; },
  get description() { return getT().exerciseGroups[id].description; },
});

export const exerciseGroups: ExerciseGroup[] = [
  group("FINGERS_CAMPUS"),
  group("UPPER"),
  group("BACK"),
  group("CORE"),
  group("LOWER"),
  group("SFP"),
];

export const findExerciseGroup = (id: string | null | undefined) =>
  exerciseGroups.find((group) => group.id === id) ?? exerciseGroups[0];
