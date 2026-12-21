import { api } from "../api";

/** Уровень сложности из справочника тренера, например «6а–6б». */
export type Level = { id: string; name: string };

const levelPath = (levelId: string) => `/levels/${encodeURIComponent(levelId)}`;

export const levelsApi = {
  async list(): Promise<Level[]> {
    const { data } = await api.get<Level[]>("/levels");
    return data;
  },
  async create(name: string): Promise<Level> {
    const { data } = await api.post<Level>("/levels", { name });
    return data;
  },
  async rename(levelId: string, name: string): Promise<Level> {
    const { data } = await api.put<Level>(levelPath(levelId), { name });
    return data;
  },
  async delete(levelId: string) {
    await api.delete(levelPath(levelId));
  },
  /** Заменяет отметки тренера у упражнения (в т. ч. из общего каталога). */
  async setExerciseLevels(exerciseId: string, levelIds: string[]): Promise<string[]> {
    const { data } = await api.put<{ levelIds: string[] }>(`/exercises/${encodeURIComponent(exerciseId)}/levels`, { levelIds });
    return data.levelIds;
  },
};
