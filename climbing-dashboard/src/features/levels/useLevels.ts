import { useEffect, useState } from "react";
import { levelsApi, type Level } from "../../api/levels/service";

/** Справочник уровней тренера; для остальных ролей — пустой список без запроса. */
export const useLevels = (enabled: boolean) => {
  const [levels, setLevels] = useState<Level[]>([]);
  useEffect(() => {
    if (!enabled) return;
    levelsApi.list().then(setLevels).catch(() => setLevels([]));
  }, [enabled]);
  return [levels, setLevels] as const;
};
