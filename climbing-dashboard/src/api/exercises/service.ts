import { api } from "../api";

export type Exercise = {
  id: string;
  category: string;
  name: string;
  description: string | null;
  workSeconds: number | null;
  restSeconds: number | null;
  cycles: number | null;
  sets: number | null;
  restBetweenSets: number | null;
  restBetweenSetsMax: number | null;
  repetitions: string | null;
  loadPercent: number | null;
  loadStandardLeft: string | null;
  loadStandardRight: string | null;
  edgeSizeMm: string | null;
  footSupport: string | null;
};

export const exercisesApi = {
  async list(category = "FINGERS_CAMPUS"): Promise<Exercise[]> {
    const { data } = await api.get<Exercise[]>("/exercises", { params: { category } });
    return data;
  },
};
