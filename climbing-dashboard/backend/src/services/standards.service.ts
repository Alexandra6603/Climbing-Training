import { standardsRepository } from '../repositories/standards.repository.js';
import { groupsRepository } from '../repositories/groups.repository.js';
import { badRequest, conflict, forbidden, notFound } from '../http/errors.js';

export const standardsService = {
  /** Каталог и личные нормативы пользователя. own — личный: его можно менять и удалять. */
  async getStandards(userId: string) {
    const standards = await standardsRepository.getStandards(userId);
    return standards.map(mapStandard);
  },

  /** Нормативы ученика (каталог и его личные) — только его тренеру. */
  async getStudentStandards(actor: { id: string; profileType: string | null }, userId: string) {
    await assertTrainerOf(actor, userId);
    return this.getStandards(userId);
  },

  async createStandard(userId: string, input: unknown) {
    const data = parseStandardInput(input);
    if ((await standardsRepository.countOwnStandards(userId)) >= MAX_OWN_STANDARDS) {
      throw badRequest(`Можно завести не больше ${MAX_OWN_STANDARDS} своих нормативов.`);
    }
    await assertUniqueName(userId, data.name);
    return mapStandard(await standardsRepository.createStandard(userId, data));
  },

  /** Меняет свой норматив. Единицу нельзя менять, когда уже есть результаты: они хранятся в базовых единицах. */
  async updateStandard(userId: string, standardId: string, input: unknown) {
    const standard = await standardsRepository.findOwnStandard(standardId, userId);
    if (!standard) throw notFound('Норматив не найден.');
    const data = parseStandardInput(input);
    await assertUniqueName(userId, data.name, standardId);
    if (data.unit !== standard.unit && (await standardsRepository.countStandardValues(standardId)) > 0) {
      throw conflict('Единицу нельзя поменять: по нормативу уже есть результаты.');
    }
    return mapStandard(await standardsRepository.updateStandard(standardId, data));
  },

  /** Удаляет свой норматив вместе с результатами по нему. */
  async deleteStandard(userId: string, standardId: string) {
    if (!(await standardsRepository.findOwnStandard(standardId, userId))) throw notFound('Норматив не найден.');
    await standardsRepository.deleteStandard(standardId, userId);
  },

  async getStandardsAttempts(userId: string) {
    const attempts = await standardsRepository.getStandardsAttempts(userId);
  
    return attempts.map(mapAttempt);
  },

  /** Нормативы ученика — только его тренеру (ученик состоит в одной из групп тренера). */
  async getStudentAttempts(actor: { id: string; profileType: string | null }, userId: string) {
    await assertTrainerOf(actor, userId);
    return this.getStandardsAttempts(userId);
  },

  async createStandardsAttempt(userId: string, standardId: string, value: number) {
    const standard = await standardsRepository.findAccessibleStandard(standardId, userId);
    if (!standard) return { created: false as const, nextAvailableDate: null };
    const storedValue = toStorageValue(value, standard.unit);
    const latestAttempt = await standardsRepository.findLatestAttempt(userId);

    if (latestAttempt) {
      const nextAvailableDate = addMonths(latestAttempt.date, 3);
  
      if (new Date() < nextAvailableDate) {
        return {
          created: false as const,
          nextAvailableDate,
        };
      }
    }
  
    const attempt = await standardsRepository.createAttempt(userId, standardId, storedValue)
  
    return {
      created: true as const,
      attempt: mapAttempt(attempt),
    };
  },
  
  async saveStandardAttempt(
    userId: string,
    attemptId: string,
    standardId: string,
    value: number,
  ) {
    const standard = await standardsRepository.findAccessibleStandard(standardId, userId);
    if (!standard) return { saved: false as const, reason: 'notFound' as const };
    const storedValue = toStorageValue(value, standard.unit);
    const attempt = await standardsRepository.findUniqueAttempt(attemptId, userId)
  
    if (!attempt) {
      return { saved: false as const, reason: 'notFound' as const };
    }
  
    if (attempt.status !== 'inProgress') {
      return { saved: false as const, reason: 'notInProgress' as const };
    }
  
    await standardsRepository.saveAttemptValue(attemptId, standardId, storedValue)
  
    const updatedAttempt = await standardsRepository.updatedAttempt(attemptId)
  
    return {
      saved: true as const,
      attempt: mapAttempt(updatedAttempt),
    };
  },

  async completeStandardsAttempt(userId: string, attemptId: string) {
    const attempt = await standardsRepository.findUniqueAttempt(attemptId, userId);

    if (!attempt) {
      return { completed: false as const, reason: 'notFound' as const };
    }

    if (attempt.status !== 'inProgress') {
      return { completed: false as const, reason: 'notInProgress' as const };
    }

    const updatedAttempt = await standardsRepository.completeAttempt(attemptId);

    return {
      completed: true as const,
      attempt: mapAttempt(updatedAttempt),
    };
  },

  /** Прошлые сдачи задним числом: сразу завершены, на правило «раз в 3 месяца» не влияют. */
  async addHistory(userId: string, entries: unknown) {
    if (!Array.isArray(entries) || entries.length === 0) throw badRequest('Добавьте хотя бы одну сдачу.');
    if (entries.length > MAX_HISTORY_ENTRIES) throw badRequest(`За раз можно внести не больше ${MAX_HISTORY_ENTRIES} сдач.`);
    const units = await standardUnits(userId);
    const parsed = entries.map((entry) => parseHistoryEntry(entry, units));
    const created = await standardsRepository.createHistoryAttempts(userId, parsed);
    return created.map(mapAttempt);
  },

  /** Правка прошлой сдачи: дата и полный набор значений. Сдачи в приложении так не меняются. */
  async updateHistory(userId: string, attemptId: string, entry: unknown) {
    if (!(await standardsRepository.findManualAttempt(attemptId, userId))) throw notFound('Сдача не найдена.');
    const { date, values } = parseHistoryEntry(entry, await standardUnits(userId));
    return mapAttempt(await standardsRepository.replaceHistoryAttempt(attemptId, date, values));
  },

  async deleteHistory(userId: string, attemptId: string) {
    if (!(await standardsRepository.findManualAttempt(attemptId, userId))) throw notFound('Сдача не найдена.');
    await standardsRepository.deleteAttempt(attemptId);
  },

  async deleteLatestStandardsAttempt(userId: string) {
    const latestAttempt = await standardsRepository.findLatestAttempt(userId)

    if (!latestAttempt) {
      return { deleted: false as const, reason: 'notFound' as const };
    }

    if (latestAttempt.status !== 'inProgress') {
      return { deleted: false as const, reason: 'notInProgress' as const };
    }

    await standardsRepository.deleteLatestAttempt(latestAttempt.id)

    return { deleted: true as const };
  },
};

function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getDate();

  result.setDate(1);
  result.setMonth(result.getMonth() + months);

  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();

  result.setDate(Math.min(day, lastDay));

  return result;
}

const MAX_HISTORY_ENTRIES = 100;
const MAX_OWN_STANDARDS = 50;
const MAX_NAME_LENGTH = 60;
const UNITS = ['kg', 'cm', 'sec', 'rep'];

async function assertTrainerOf(actor: { id: string; profileType: string | null }, userId: string) {
  if (actor.profileType !== 'TRAINER' || !(await groupsRepository.isStudentOf(actor.id, userId))) {
    throw forbidden('Нормативы можно смотреть только у учеников своих групп.');
  }
}

function mapStandard(standard: { id: string; name: string; nameEn: string | null; unit: string; userId: string | null }) {
  return {
    id: standard.id,
    name: standard.name,
    nameEn: standard.nameEn,
    unit: standard.unit === 'sm' ? 'cm' : standard.unit,
    own: standard.userId !== null,
  };
}

function parseStandardInput(input: unknown) {
  const { name, unit } = (input && typeof input === 'object' ? input : {}) as { name?: unknown; unit?: unknown };
  const trimmed = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  if (!trimmed) throw badRequest('Укажите название норматива.');
  if (trimmed.length > MAX_NAME_LENGTH) throw badRequest(`Название: не больше ${MAX_NAME_LENGTH} символов.`);
  if (typeof unit !== 'string' || !UNITS.includes(unit)) throw badRequest('Выберите единицу: кг, см, секунды или повторения.');
  return { name: trimmed, unit };
}

/** Название не должно совпадать с нормативом каталога или другим своим (без учёта регистра, на любом языке). */
async function assertUniqueName(userId: string, name: string, exceptId?: string) {
  const lower = name.toLowerCase();
  const standards = await standardsRepository.getStandards(userId);
  const taken = standards.some((standard) => standard.id !== exceptId
    && [standard.name, standard.nameEn].some((existing) => existing?.toLowerCase() === lower));
  if (taken) throw conflict('Норматив с таким названием уже есть.');
}
const EARLIEST_HISTORY_DATE = '1980-01-01';

async function standardUnits(userId: string) {
  const standards = await standardsRepository.getStandards(userId);
  return new Map(standards.map((standard) => [standard.id, standard.unit]));
}

/** { date: 'YYYY-MM-DD', values: { [standardId]: число } } → дата (полдень UTC, чтобы день не съезжал по часовым поясам) и значения в базовых единицах. */
function parseHistoryEntry(entry: unknown, units: Map<string, string>) {
  if (!entry || typeof entry !== 'object') throw badRequest('Некорректная сдача.');
  const { date, values } = entry as { date?: unknown; values?: unknown };

  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw badRequest('Укажите дату сдачи.');
  const parsedDate = new Date(`${date}T12:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) throw badRequest('Некорректная дата сдачи.');
  // Запас в сутки: у пользователя восточнее UTC «сегодня» может быть уже завтра по UTC.
  if (date < EARLIEST_HISTORY_DATE || parsedDate.getTime() > Date.now() + 36 * 60 * 60 * 1000) {
    throw badRequest('Дата сдачи не может быть в будущем.');
  }

  if (!values || typeof values !== 'object' || Array.isArray(values)) throw badRequest('Укажите значения нормативов.');
  const parsedValues = Object.entries(values as Record<string, unknown>).map(([standardId, value]) => {
    const unit = units.get(standardId);
    if (!unit) throw badRequest('Норматив не найден.');
    if (typeof value !== 'number' || value < 0) throw badRequest('Введите корректное числовое значение.');
    return { standardId, value: toStorageValue(value, unit) };
  });
  if (parsedValues.length === 0) throw badRequest('Укажите хотя бы одно значение норматива.');

  return { date: parsedDate, values: parsedValues };
}

function mapAttempt(attempt: {
  id: string;
  date: Date;
  status: string;
  source?: string;
  values: { standardId: string; value: number; standard: { unit: string } }[];
}) {
  return {
    id: attempt.id,
    date: attempt.date,
    status: attempt.status,
    source: attempt.source ?? 'app',
    values: Object.fromEntries(
      attempt.values.map((item) => [
        item.standardId,
        fromStorageValue(item.value, item.standard.unit),
      ]),
    ),
  };
}

function storageFactor(unit: string): number {
  if (unit === 'kg') return 1000;
  if (unit === 'cm' || unit === 'sm') return 10;
  return 1;
}

function toStorageValue(value: number, unit: string): number {
  if (!Number.isFinite(value)) throw badRequest('Введите корректное числовое значение.');
  const scaled = value * storageFactor(unit);
  const rounded = Math.round(scaled);
  if (Math.abs(scaled - rounded) > 1e-8) throw badRequest('Слишком много знаков после запятой для этого норматива.');
  if ((unit === 'sec' || unit === 'rep') && !Number.isInteger(value)) {
    throw badRequest('Для секунд и повторений укажите целое число.');
  }
  return rounded;
}

function fromStorageValue(value: number, unit: string): number {
  return value / storageFactor(unit);
}
