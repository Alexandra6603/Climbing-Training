import { api } from "../api";
import type { Workout, WorkoutInput, WorkoutNote, WorkoutSummary, WorkoutTarget } from "./types";
import { localizeWorkout } from "../../i18n/localizeData";

const workoutPath = (workoutId: string) => `/workouts/${encodeURIComponent(workoutId)}`;

export const workoutsApi = {
  async list(filter: { groupId?: string; userId?: string } = {}): Promise<WorkoutSummary[]> {
    const { data } = await api.get<WorkoutSummary[]>("/workouts", { params: filter });
    return data;
  },
  async get(workoutId: string): Promise<Workout> {
    const { data } = await api.get<Workout>(workoutPath(workoutId));
    return localizeWorkout(data);
  },
  async create(target: WorkoutTarget, workout: WorkoutInput): Promise<Workout> {
    const { data } = await api.post<Workout>("/workouts", { ...workout, target });
    return localizeWorkout(data);
  },
  async update(workoutId: string, workout: WorkoutInput): Promise<Workout> {
    const { data } = await api.put<Workout>(workoutPath(workoutId), workout);
    return localizeWorkout(data);
  },
  /** Копии той же тренировки на другие даты и/или другим адресатам; создаются все или ни одной. */
  async copy(workoutId: string, copies: { date: string | null; target: WorkoutTarget }[], name?: string): Promise<{ ids: string[] }> {
    const { data } = await api.post<{ ids: string[] }>(`${workoutPath(workoutId)}/copy`, { copies, name });
    return data;
  },
  async delete(workoutId: string) {
    await api.delete(workoutPath(workoutId));
  },
  async addNote(workoutId: string, itemId: string, note: { date: string; text: string; weightKg: number | null }): Promise<WorkoutNote> {
    const { data } = await api.post<WorkoutNote>(`${workoutPath(workoutId)}/exercises/${encodeURIComponent(itemId)}/notes`, note);
    return data;
  },
  async deleteNote(workoutId: string, itemId: string, noteId: string) {
    await api.delete(`${workoutPath(workoutId)}/exercises/${encodeURIComponent(itemId)}/notes/${encodeURIComponent(noteId)}`);
  },
};
