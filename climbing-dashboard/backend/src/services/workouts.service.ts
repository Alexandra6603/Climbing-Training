import { workoutsRepository, type NoteEntry, type WorkoutFields, type WorkoutTarget } from '../repositories/workouts.repository.js';
import { groupsRepository } from '../repositories/groups.repository.js';
import { badRequest, forbidden, notFound } from '../http/errors.js';

export type TargetInput =
  | { type: 'SELF' }
  | { type: 'GROUP'; groupId: string }
  | { type: 'USER'; userId: string };

type Actor = { id: string; profileType: string | null };

const workoutNotFound = () => notFound('Тренировка не найдена.');

/** Права на запись: себе — любой; группе — её тренер; ученику — тренер группы, где он состоит. */
async function resolveTarget(actor: Actor, target: TargetInput): Promise<WorkoutTarget> {
  if (target.type === 'SELF') return { userId: actor.id };
  if (actor.profileType !== 'TRAINER') throw forbidden('Назначать тренировки другим может только тренер.');

  if (target.type === 'GROUP') {
    const group = await groupsRepository.findWithMembers(target.groupId);
    if (!group || group.trainerId !== actor.id) throw forbidden('Это не ваша группа.');
    return { groupId: group.id };
  }

  if (target.userId === actor.id) return { userId: actor.id };
  if (!(await groupsRepository.isStudentOf(actor.id, target.userId))) {
    throw forbidden('Этот скалолаз не состоит в ваших группах.');
  }
  return { userId: target.userId };
}

/**
 * Проверяет, что упражнения доступны автору, и приводит параметры таймера к формату упражнения:
 * для TIMER они обязательны (кроме копирования), для остальных — сбрасываются. Задание (подходы, повторения, вес) —
 * только у упражнений на повторы, вес — только если упражнение с отягощением.
 */
async function normalizeExercises(actorId: string, fields: WorkoutFields, { requireTimer = true } = {}): Promise<WorkoutFields> {
  const ids = [...new Set(fields.exercises.map(({ exerciseId }) => exerciseId))];
  const exercises = ids.length ? await workoutsRepository.findUsableExercises(actorId, ids) : [];
  if (exercises.length !== ids.length) throw badRequest('Некоторые упражнения не найдены или недоступны.');
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  return {
    ...fields,
    exercises: fields.exercises.map((item) => {
      const exercise = byId.get(item.exerciseId)!;
      if (exercise.format !== 'TIMER') {
        const target = item.target && { ...item.target, weightKg: exercise.withWeight ? item.target.weightKg : null };
        const empty = !target || (target.sets === null && target.reps === null && target.weightKg === null);
        return { ...item, timer: null, target: empty ? null : target };
      }
      // При копировании переносим как есть: упражнение могли перевести на таймер уже после сохранения тренировки.
      if (!item.timer && !requireTimer) return { ...item, target: null };
      if (!item.timer) throw badRequest(`Задайте все параметры таймера для «${exercise.name}».`);
      return { ...item, target: null };
    }),
  };
}

async function requireAuthor(actorId: string, workoutId: string) {
  const workout = await workoutsRepository.findMeta(workoutId);
  if (!workout) throw workoutNotFound();
  if (workout.createdById !== actorId) {
    // Не раскрываем, существует ли чужая тренировка, если её не видно.
    if (!(await workoutsRepository.findVisible(actorId, workoutId))) throw workoutNotFound();
    throw forbidden('Изменять тренировку может только её автор.');
  }
  return workout;
}

export const workoutsService = {
  async list(actorId: string, filter: { groupId?: string; userId?: string }) {
    const workouts = await workoutsRepository.list(actorId, filter);
    return workouts.map(({ _count, ...workout }) => ({
      ...workout,
      exerciseCount: _count.exercises,
      canEdit: workout.createdById === actorId,
    }));
  },

  /** Заметки в ответе — только свои: тренер не видит заметки учеников. */
  async get(actorId: string, workoutId: string) {
    const workout = await workoutsRepository.findVisible(actorId, workoutId);
    if (!workout) throw workoutNotFound();
    const { _count, ...rest } = workout;
    return { ...rest, exerciseCount: _count.exercises, canEdit: workout.createdById === actorId };
  },

  async create(actor: Actor, target: TargetInput, fields: WorkoutFields) {
    const resolved = await resolveTarget(actor, target);
    const normalized = await normalizeExercises(actor.id, { ...fields, exercises: fields.exercises.map(({ id: _id, ...item }) => item) });
    const workout = await workoutsRepository.create(actor.id, resolved, normalized);
    return this.get(actor.id, workout.id);
  },

  /**
   * Копирует содержимое тренировки (название, заметку, упражнения с заданиями) на другие даты
   * и/или другим адресатам. Копировать может только автор (в чужой тренировке бывают личные упражнения
   * автора, недоступные другим). Права на адресата проверяются так же, как при создании.
   * Личные заметки к упражнениям не копируются. name — новое название копий, null — как у исходной.
   */
  async copy(actor: Actor, workoutId: string, copies: { target: TargetInput; date: Date | null }[], name: string | null = null) {
    await requireAuthor(actor.id, workoutId);
    const source = await workoutsRepository.findVisible(actor.id, workoutId);
    if (!source) throw workoutNotFound();
    const fields = await normalizeExercises(actor.id, {
      name: name ?? source.name,
      date: null,
      note: source.note,
      exercises: source.exercises.map((item) => ({
        exerciseId: item.exerciseId,
        note: item.note,
        timer: item.workSeconds === null ? null : {
          prepSeconds: item.prepSeconds ?? 0,
          workSeconds: item.workSeconds,
          restSeconds: item.restSeconds ?? 0,
          cycles: item.cycles ?? 1,
          sets: item.sets ?? 1,
          restBetweenSets: item.restBetweenSets ?? 0,
        },
        target: { sets: item.targetSets, reps: item.targetReps, weightKg: item.targetWeightKg },
      })),
    }, { requireTimer: false });
    const resolved = [];
    for (const { target, date } of copies) resolved.push({ target: await resolveTarget(actor, target), date });
    const created = await workoutsRepository.createCopies(actor.id, resolved, fields);
    return { ids: created.map(({ id }) => id) };
  },

  /** Адресата после создания не меняем: проще пересоздать, чем разбираться с правами переноса. */
  async update(actor: Actor, workoutId: string, fields: WorkoutFields) {
    const meta = await requireAuthor(actor.id, workoutId);
    const existing = new Map(meta.exercises.map((item) => [item.id, item.exerciseId]));
    for (const item of fields.exercises) {
      if (item.id && existing.get(item.id) !== item.exerciseId) {
        throw badRequest('Упражнение тренировки не найдено — обновите страницу.');
      }
    }
    await workoutsRepository.update(workoutId, await normalizeExercises(actor.id, fields));
    return this.get(actor.id, workoutId);
  },

  async delete(actorId: string, workoutId: string) {
    await requireAuthor(actorId, workoutId);
    await workoutsRepository.delete(workoutId);
  },

  /** Записать заметку может любой, кто видит тренировку; запись принадлежит ему. */
  async addNote(actorId: string, workoutId: string, itemId: string, date: Date, entry: NoteEntry) {
    const workout = await workoutsRepository.findVisible(actorId, workoutId);
    if (!workout) throw workoutNotFound();
    const item = workout.exercises.find(({ id }) => id === itemId);
    if (!item) throw notFound('Упражнение не найдено в тренировке.');
    if (entry.weightKg !== null && !item.exercise.withWeight) {
      throw badRequest('Вес можно записать только у упражнения с отягощением.');
    }
    return workoutsRepository.addNote(itemId, actorId, date, entry);
  },

  async deleteNote(actorId: string, workoutId: string, itemId: string, noteId: string) {
    const note = await workoutsRepository.findNote(noteId);
    if (!note || note.workoutExerciseId !== itemId || note.workoutExercise.workoutId !== workoutId) {
      throw notFound('Заметка не найдена.');
    }
    if (note.userId !== actorId) throw forbidden('Удалять можно только свои заметки.');
    await workoutsRepository.deleteNote(noteId);
  },
};
