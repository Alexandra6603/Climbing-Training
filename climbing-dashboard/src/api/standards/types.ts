export type StandardUnit = "kg" | "cm" | "sec" | "rep";

export interface Standard {
  id: string;
  name: string;
  unit: StandardUnit;
  /** Личный норматив пользователя: его можно переименовать и удалить. Каталог — только чтение. */
  own?: boolean;
}

export interface StandardInput {
  name: string;
  unit: StandardUnit;
}

export interface StandardsAttempt {
  id: string;
  date: string;
  status: 'completed' | 'inProgress';
  /** app — сдача в приложении; manual — прошлая сдача, внесённая задним числом (её можно править и удалять). */
  source: 'app' | 'manual';
  values: Record<string, number | string>;
}

/** Прошлая сдача для внесения задним числом: дата YYYY-MM-DD и значения по нормативам. */
export interface StandardsHistoryEntry {
  date: string;
  values: Record<string, number>;
}

export interface DataToAdd {
  id: number;
  value: number;
  idDate: string;
}

export interface CurrentAttemptEdit {
  attemptId: string;
  standardId: string;
  value: string;
}
