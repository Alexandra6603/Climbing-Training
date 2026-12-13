import type { Language } from '../i18n/language.js';
import { timersRepository, type TimerInput } from '../repositories/timers.repository.js';

const defaultTimerParams: Omit<TimerInput, 'name'>[] = [
  { prep: 5, work: 7, rest: 3, cycles: 3, sets: 2, restBetweenSets: 15 },
  { prep: 10, work: 7, rest: 3, cycles: 12, sets: 3, restBetweenSets: 180 },
  { prep: 10, work: 40, rest: 20, cycles: 3, sets: 3, restBetweenSets: 240 },
];

/** Стартовые таймеры нового пользователя; названия — на его языке. */
export const defaultTimers = (language: Language = 'ru'): TimerInput[] =>
  defaultTimerParams.map((params, index) => ({ name: `${language === 'en' ? 'Workout' : 'Тренировка'} ${index + 1}`, ...params }));

export const timersService = {
  list(userId: string) {
    return timersRepository.list(userId);
  },

  async ensureDefaults(userId: string, language: Language = 'ru') {
    if ((await timersRepository.countForUser(userId)) === 0) {
      await timersRepository.createDefaults(userId, defaultTimers(language));
    }
  },

  find(userId: string, timerId: string) {
    return timersRepository.find(userId, timerId);
  },

  create(userId: string, data: TimerInput) {
    return timersRepository.create(userId, data);
  },

  async update(userId: string, timerId: string, data: TimerInput) {
    const result = await timersRepository.update(userId, timerId, data);
    if (result.count === 0) return null;
    return timersRepository.find(userId, timerId);
  },

  async delete(userId: string, timerId: string) {
    const result = await timersRepository.delete(userId, timerId);
    return result.count > 0;
  },
};
