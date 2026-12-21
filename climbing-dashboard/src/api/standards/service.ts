import type { Standard, StandardInput, StandardsAttempt, StandardsHistoryEntry } from "./types";
import { api } from "../api";
import { localizeStandard } from "../../i18n/localizeData";

export interface StandardsApi {
  getStandards: (userId?: string) => Promise<Standard[]>; // каталог и личные; userId — ученик, для тренера
  createStandard: (input: StandardInput) => Promise<Standard>;
  updateStandard: (standardId: string, input: StandardInput) => Promise<Standard>;
  /** Удаляет личный норматив вместе с результатами по нему. */
  deleteStandard: (standardId: string) => Promise<void>;
  getStandardsAttempts: (userId?: string) => Promise<StandardsAttempt[]>; // userId — ученик, для тренера
  createStandardsAttempt: (standardId: string, value: number) => Promise<StandardsAttempt>; //post? ПОЯСНЕНИЕ: для добавления попытки с фронта ничего передавать не нужно
  //просто доваляем новый элемент в начало массива, в ответе ничего не возвращаем (умпех или ошибка)
  saveStandardAttempt: (attemptId: string, standardId: string, value: number) => Promise<StandardsAttempt>;
  completeStandardsAttempt: (attemptId: string) => Promise<StandardsAttempt>;
  deleteStandardsAttempt: () => Promise<void>; //delete
  /** Прошлые сдачи задним числом — сразу завершены. */
  addHistory: (entries: StandardsHistoryEntry[]) => Promise<StandardsAttempt[]>;
  updateHistory: (attemptId: string, entry: StandardsHistoryEntry) => Promise<StandardsAttempt>;
  deleteHistory: (attemptId: string) => Promise<void>;
  //saveStandardAttempt: (attempt: CurrentAttemptEdit) => Promise<void>; //хз, чисто сохранение одного поля, подумать как лучше передавать
}

export const standardsApi: StandardsApi = {
  async getStandards(userId?: string) {
    const response = await api.get<Standard[]>("/standards", { params: userId ? { userId } : undefined });
    return response.data.map(localizeStandard);
  },

  async createStandard(input) {
    const { data } = await api.post<Standard>("/standards", input);
    return localizeStandard(data);
  },

  async updateStandard(standardId, input) {
    const { data } = await api.put<Standard>(`/standards/${encodeURIComponent(standardId)}`, input);
    return localizeStandard(data);
  },

  async deleteStandard(standardId) {
    await api.delete(`/standards/${encodeURIComponent(standardId)}`);
  },

  async getStandardsAttempts(userId?: string) {
    const response = await api.get("/standards/attempts", { params: userId ? { userId } : undefined });
    return response.data;
  },

  async createStandardsAttempt(
    standardId: string,
    value: number,
  ): Promise<StandardsAttempt> {
    const { data } = await api.post<StandardsAttempt>(
      '/standards/attempts',
      { standardId, value },
    );
  
    return data;
  },

  async saveStandardAttempt(
    attemptId: string,
    standardId: string,
    value: number,
  ): Promise<StandardsAttempt> {
    const { data } = await api.put<StandardsAttempt>(
      `/standards/attempts/${encodeURIComponent(attemptId)}`,
      { 
        standardId,
        value,
      },
    );
  
    return data;
  },

  async completeStandardsAttempt(attemptId: string): Promise<StandardsAttempt> {
    const { data } = await api.put<StandardsAttempt>(
      `/standards/attempts/${encodeURIComponent(attemptId)}/complete`,
    );

    return data;
  },

  async deleteStandardsAttempt(): Promise<void> {
    await api.delete('/standards/delete-last-attempt');
  },

  async addHistory(entries) {
    const { data } = await api.post<StandardsAttempt[]>('/standards/history', { entries });
    return data;
  },

  async updateHistory(attemptId, entry) {
    const { data } = await api.put<StandardsAttempt>(`/standards/history/${encodeURIComponent(attemptId)}`, entry);
    return data;
  },

  async deleteHistory(attemptId) {
    await api.delete(`/standards/history/${encodeURIComponent(attemptId)}`);
  },
}
