import { getLanguage } from './language';

/** Английские версии текстов каталога с сервера. У личных упражнений их нет. */
type ExerciseTranslations = {
  nameEn?: string | null;
  descriptionEn?: string | null;
  repetitionsEn?: string | null;
  footSupportEn?: string | null;
};

/**
 * Подставляет английские тексты каталога, если интерфейс на английском.
 * Делается сразу при загрузке, поэтому экраны просто показывают exercise.name.
 */
export function localizeExercise<T extends { name: string; description: string | null; repetitions: string | null; footSupport: string | null }>(exercise: T & ExerciseTranslations): T {
  if (getLanguage() !== 'en') return exercise;
  return {
    ...exercise,
    name: exercise.nameEn || exercise.name,
    description: exercise.descriptionEn || exercise.description,
    repetitions: exercise.repetitionsEn || exercise.repetitions,
    footSupport: exercise.footSupportEn || exercise.footSupport,
  };
}

export function localizeStandard<T extends { name: string }>(standard: T & { nameEn?: string | null }): T {
  if (getLanguage() !== 'en') return standard;
  return { ...standard, name: standard.nameEn || standard.name };
}

/** Упражнения внутри тренировки. */
export function localizeWorkout<T extends { exercises?: { exercise: Parameters<typeof localizeExercise>[0] }[] }>(workout: T): T {
  if (!workout.exercises) return workout;
  return { ...workout, exercises: workout.exercises.map((item) => ({ ...item, exercise: localizeExercise(item.exercise) })) };
}
