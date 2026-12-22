import { ChevronsUp, Dumbbell, Footprints, Hand, ShieldCheck, Target, type LucideIcon } from "lucide-react";
import { getT } from "../../i18n/dictionaries";

type GroupId = "FINGERS_CAMPUS" | "UPPER" | "BACK" | "CORE" | "LOWER" | "SFP";
export type ExerciseGroup = { id: GroupId; readonly title: string; readonly description: string; icon: LucideIcon };

/** Название и описание берутся на текущем языке в момент обращения. */
const group = (id: GroupId, icon: LucideIcon): ExerciseGroup => ({
  id,
  icon,
  get title() { return getT().exerciseGroups[id].title; },
  get description() { return getT().exerciseGroups[id].description; },
});

export const exerciseGroups: ExerciseGroup[] = [
  group("FINGERS_CAMPUS", Hand),
  group("UPPER", Dumbbell),
  group("BACK", ChevronsUp),
  group("CORE", Target),
  group("LOWER", Footprints),
  group("SFP", ShieldCheck),
];

export const findExerciseGroup = (id: string | null | undefined) =>
  exerciseGroups.find((group) => group.id === id) ?? exerciseGroups[0];
