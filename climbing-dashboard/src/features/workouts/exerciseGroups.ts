import { ChevronsUp, Dumbbell, Footprints, Hand, Target, type LucideIcon } from "lucide-react";

export type ExerciseGroup = { id: string; title: string; description: string; icon: LucideIcon };

export const exerciseGroups: ExerciseGroup[] = [
  { id: "FINGERS_CAMPUS", title: "Висы · кампус", description: "Пальцевая сила и специальные упражнения на кампусборде.", icon: Hand },
  { id: "UPPER", title: "Верх", description: "Руки, плечи и жимовые упражнения.", icon: Dumbbell },
  { id: "BACK", title: "Спина", description: "Подтягивания и тяги.", icon: ChevronsUp },
  { id: "CORE", title: "Пресс", description: "Кор: висы на ногах, скручивания, планки.", icon: Target },
  { id: "LOWER", title: "Низ", description: "Ноги: приседания и прыжки.", icon: Footprints },
];

export const findExerciseGroup = (id: string | null | undefined) =>
  exerciseGroups.find((group) => group.id === id) ?? exerciseGroups[0];
