import { beforeEach, describe, expect, it, vi } from 'vitest';
import { workoutsService, type TargetInput } from './workouts.service.js';
import { workoutsRepository, type WorkoutFields } from '../repositories/workouts.repository.js';
import { groupsRepository } from '../repositories/groups.repository.js';

vi.mock('../repositories/workouts.repository.js', () => ({
  workoutsRepository: {
    list: vi.fn(),
    findVisible: vi.fn(),
    findMeta: vi.fn(),
    findUsableExercises: vi.fn(),
    create: vi.fn(),
    createCopies: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    addNote: vi.fn(),
    findNote: vi.fn(),
    deleteNote: vi.fn(),
  },
}));

vi.mock('../repositories/groups.repository.js', () => ({
  groupsRepository: {
    findWithMembers: vi.fn(),
    isStudentOf: vi.fn(),
  },
}));

const workouts = vi.mocked(workoutsRepository);
const groups = vi.mocked(groupsRepository);

const trainer = { id: 'trainer-1', profileType: 'TRAINER' };
const climber = { id: 'climber-1', profileType: 'CLIMBER' };
const student = 'student-1';

const timer = { prepSeconds: 5, workSeconds: 7, restSeconds: 3, cycles: 6, sets: 3, restBetweenSets: 180 };
const exercises = {
  pullups: { id: 'ex-pullups', name: 'Подтягивания', format: 'REPS', withWeight: true },
  pushups: { id: 'ex-pushups', name: 'Отжимания', format: 'REPS', withWeight: false },
  hangs: { id: 'ex-hangs', name: 'Висы', format: 'TIMER' },
};

const fields = (items: WorkoutFields['exercises'] = []): WorkoutFields => ({
  name: 'Сила пальцев',
  date: null,
  note: null,
  exercises: items,
});

const visibleWorkout = (createdById: string) => ({
  id: 'workout-1',
  createdById,
  exercises: [
    { id: 'item-1', exerciseId: exercises.pullups.id, exercise: exercises.pullups },
    { id: 'item-2', exerciseId: exercises.pushups.id, exercise: exercises.pushups },
  ],
  _count: { exercises: 2 },
});

const status = (promise: Promise<unknown>) =>
  promise.then(() => 'ok', (error: { status?: number }) => error.status);

beforeEach(() => {
  workouts.findUsableExercises.mockImplementation(((_userId: string, ids: string[]) =>
    Promise.resolve(Object.values(exercises).filter(({ id }) => ids.includes(id)))) as never);
  workouts.create.mockResolvedValue({ id: 'workout-1' } as never);
  workouts.findVisible.mockResolvedValue(visibleWorkout(trainer.id) as never);
});

describe('кому можно назначить тренировку', () => {
  const create = (actor: typeof trainer, target: TargetInput) =>
    status(workoutsService.create(actor, target, fields()));

  it('любой может создать тренировку себе', async () => {
    expect(await create(climber, { type: 'SELF' })).toBe('ok');
    expect(workouts.create).toHaveBeenCalledWith(climber.id, { userId: climber.id }, expect.anything());
  });

  it('скалолаз не может назначать тренировки группе или другому человеку', async () => {
    expect(await create(climber, { type: 'GROUP', groupId: 'group-1' })).toBe(403);
    expect(await create(climber, { type: 'USER', userId: student })).toBe(403);
    expect(workouts.create).not.toHaveBeenCalled();
  });

  it('тренер может назначить тренировку своей группе', async () => {
    groups.findWithMembers.mockResolvedValue({ id: 'group-1', trainerId: trainer.id } as never);
    expect(await create(trainer, { type: 'GROUP', groupId: 'group-1' })).toBe('ok');
    expect(workouts.create).toHaveBeenCalledWith(trainer.id, { groupId: 'group-1' }, expect.anything());
  });

  it('тренер не может назначить тренировку чужой или несуществующей группе', async () => {
    groups.findWithMembers.mockResolvedValue({ id: 'group-2', trainerId: 'trainer-2' } as never);
    expect(await create(trainer, { type: 'GROUP', groupId: 'group-2' })).toBe(403);
    groups.findWithMembers.mockResolvedValue(null);
    expect(await create(trainer, { type: 'GROUP', groupId: 'missing' })).toBe(403);
    expect(workouts.create).not.toHaveBeenCalled();
  });

  it('тренер может назначить тренировку ученику из своей группы', async () => {
    groups.isStudentOf.mockResolvedValue(true);
    expect(await create(trainer, { type: 'USER', userId: student })).toBe('ok');
    expect(groups.isStudentOf).toHaveBeenCalledWith(trainer.id, student);
    expect(workouts.create).toHaveBeenCalledWith(trainer.id, { userId: student }, expect.anything());
  });

  it('тренер не может назначить тренировку человеку не из своих групп', async () => {
    groups.isStudentOf.mockResolvedValue(false);
    expect(await create(trainer, { type: 'USER', userId: 'someone' })).toBe(403);
    expect(workouts.create).not.toHaveBeenCalled();
  });
});

describe('проверка упражнений', () => {
  it('недоступное упражнение — 400', async () => {
    workouts.findUsableExercises.mockResolvedValue([exercises.pullups] as never);
    const result = workoutsService.create(climber, { type: 'SELF' }, fields([
      { exerciseId: exercises.pullups.id, note: null, timer: null },
      { exerciseId: 'someone-elses-exercise', note: null, timer: null },
    ]));
    expect(await status(result)).toBe(400);
    expect(workouts.create).not.toHaveBeenCalled();
  });

  it('упражнение с таймером без параметров таймера — 400', async () => {
    const result = workoutsService.create(climber, { type: 'SELF' }, fields([
      { exerciseId: exercises.hangs.id, note: null, timer: null },
    ]));
    expect(await status(result)).toBe(400);
  });

  it('у обычного упражнения таймер сбрасывается, у упражнения с таймером — сохраняется', async () => {
    await workoutsService.create(climber, { type: 'SELF' }, fields([
      { exerciseId: exercises.pullups.id, note: null, timer },
      { exerciseId: exercises.hangs.id, note: null, timer },
    ]));
    const saved = workouts.create.mock.calls[0][2];
    expect(saved.exercises.map((item) => item.timer)).toEqual([null, timer]);
  });

  it('задание: вес — только у упражнения с отягощением, у таймера задание сбрасывается, пустое — null', async () => {
    workouts.findUsableExercises.mockResolvedValue(Object.values(exercises) as never);
    const target = { sets: 3, reps: 8, weightKg: 12.5 };
    await workoutsService.create(climber, { type: 'SELF' }, fields([
      { exerciseId: exercises.pullups.id, note: null, timer: null, target },
      { exerciseId: exercises.pushups.id, note: null, timer: null, target },
      { exerciseId: exercises.hangs.id, note: null, timer, target },
      { exerciseId: exercises.pushups.id, note: null, timer: null, target: { sets: null, reps: null, weightKg: 5 } },
    ]));
    expect(workouts.create.mock.calls[0][2].exercises.map((item) => item.target)).toEqual([
      target,
      { sets: 3, reps: 8, weightKg: null },
      null,
      null,
    ]);
  });

  it('при создании id упражнений из запроса отбрасываются', async () => {
    await workoutsService.create(climber, { type: 'SELF' }, fields([
      { id: 'item-from-other-workout', exerciseId: exercises.pullups.id, note: null, timer: null },
    ]));
    expect(workouts.create.mock.calls[0][2].exercises[0]).not.toHaveProperty('id');
  });
});

describe('изменять и удалять может только автор', () => {
  beforeEach(() => {
    workouts.findMeta.mockResolvedValue({
      id: 'workout-1',
      createdById: trainer.id,
      exercises: [{ id: 'item-1', exerciseId: exercises.pullups.id }],
    } as never);
  });

  it('ученик, который видит тренировку тренера, получает 403', async () => {
    workouts.findVisible.mockResolvedValue(visibleWorkout(trainer.id) as never);
    expect(await status(workoutsService.update(climber, 'workout-1', fields()))).toBe(403);
    expect(await status(workoutsService.delete(climber.id, 'workout-1'))).toBe(403);
    expect(workouts.update).not.toHaveBeenCalled();
    expect(workouts.delete).not.toHaveBeenCalled();
  });

  it('посторонний получает 404 — не раскрываем, что тренировка существует', async () => {
    workouts.findVisible.mockResolvedValue(null);
    expect(await status(workoutsService.update(climber, 'workout-1', fields()))).toBe(404);
    expect(await status(workoutsService.delete(climber.id, 'workout-1'))).toBe(404);
  });

  it('автор может удалить', async () => {
    expect(await status(workoutsService.delete(trainer.id, 'workout-1'))).toBe('ok');
    expect(workouts.delete).toHaveBeenCalledWith('workout-1');
  });

  it('нельзя подменить упражнение под чужим id при обновлении', async () => {
    const result = workoutsService.update(trainer, 'workout-1', fields([
      { id: 'item-1', exerciseId: exercises.hangs.id, note: null, timer },
    ]));
    expect(await status(result)).toBe(400);
    expect(workouts.update).not.toHaveBeenCalled();
  });

  it('автор может обновить, сохраняя id существующих упражнений', async () => {
    const result = workoutsService.update(trainer, 'workout-1', fields([
      { id: 'item-1', exerciseId: exercises.pullups.id, note: 'медленно', timer: null },
    ]));
    expect(await status(result)).toBe('ok');
    expect(workouts.update).toHaveBeenCalled();
  });
});

describe('canEdit', () => {
  it('true только для автора', async () => {
    expect((await workoutsService.get(trainer.id, 'workout-1')).canEdit).toBe(true);
    expect((await workoutsService.get(climber.id, 'workout-1')).canEdit).toBe(false);
  });
});

describe('заметки', () => {
  const date = new Date('2026-12-11');
  const ok = { text: 'ок', weightKg: null };

  it('нельзя оставить заметку к невидимой тренировке', async () => {
    workouts.findVisible.mockResolvedValue(null);
    expect(await status(workoutsService.addNote(climber.id, 'workout-1', 'item-1', date, ok))).toBe(404);
    expect(workouts.addNote).not.toHaveBeenCalled();
  });

  it('нельзя оставить заметку к упражнению из другой тренировки', async () => {
    expect(await status(workoutsService.addNote(climber.id, 'workout-1', 'item-other', date, ok))).toBe(404);
    expect(workouts.addNote).not.toHaveBeenCalled();
  });

  it('заметка записывается от имени того, кто её пишет', async () => {
    await workoutsService.addNote(climber.id, 'workout-1', 'item-1', date, ok);
    expect(workouts.addNote).toHaveBeenCalledWith('item-1', climber.id, date, ok);
  });

  const note = (userId: string) => ({
    id: 'note-1',
    userId,
    workoutExerciseId: 'item-1',
    workoutExercise: { workoutId: 'workout-1' },
  });

  it('удалять можно только свои заметки — даже тренеру', async () => {
    workouts.findNote.mockResolvedValue(note(climber.id) as never);
    expect(await status(workoutsService.deleteNote(trainer.id, 'workout-1', 'item-1', 'note-1'))).toBe(403);
    expect(workouts.deleteNote).not.toHaveBeenCalled();

    expect(await status(workoutsService.deleteNote(climber.id, 'workout-1', 'item-1', 'note-1'))).toBe('ok');
    expect(workouts.deleteNote).toHaveBeenCalledWith('note-1');
  });

  it('заметка из другой тренировки — 404', async () => {
    workouts.findNote.mockResolvedValue(note(climber.id) as never);
    expect(await status(workoutsService.deleteNote(climber.id, 'workout-2', 'item-1', 'note-1'))).toBe(404);
    expect(await status(workoutsService.deleteNote(climber.id, 'workout-1', 'item-2', 'note-1'))).toBe(404);
    expect(workouts.deleteNote).not.toHaveBeenCalled();
  });
});

describe('копирование тренировки', () => {
  const source = {
    id: 'workout-1',
    name: 'Сила пальцев',
    note: 'Разминка 15 минут',
    createdById: trainer.id,
    exercises: [
      { id: 'item-1', exerciseId: exercises.pullups.id, note: '+5 кг', ...Object.fromEntries(Object.keys(timer).map((key) => [key, null])),
        targetSets: 3, targetReps: 5, targetWeightKg: 10, exercise: exercises.pullups, notes: [{ id: 'note-1' }] },
      { id: 'item-2', exerciseId: exercises.hangs.id, note: null, ...timer,
        targetSets: null, targetReps: null, targetWeightKg: null, exercise: exercises.hangs, notes: [] },
    ],
    _count: { exercises: 2 },
  };
  const day = (value: string) => new Date(`${value}T00:00:00.000Z`);

  beforeEach(() => {
    workouts.findMeta.mockResolvedValue({ id: 'workout-1', createdById: trainer.id, exercises: [] } as never);
    workouts.findVisible.mockResolvedValue(source as never);
    workouts.createCopies.mockResolvedValue([{ id: 'copy-1' }, { id: 'copy-2' }] as never);
    groups.findWithMembers.mockResolvedValue({ id: 'group-2', trainerId: trainer.id } as never);
  });

  it('копирует содержимое на несколько дат и групп одной транзакцией, без заметок', async () => {
    const result = await workoutsService.copy(trainer, 'workout-1', [
      { date: day('2026-12-24'), target: { type: 'GROUP', groupId: 'group-2' } },
      { date: day('2026-12-26'), target: { type: 'SELF' } },
    ]);
    expect(result).toEqual({ ids: ['copy-1', 'copy-2'] });
    expect(workouts.createCopies).toHaveBeenCalledWith(
      trainer.id,
      [{ target: { groupId: 'group-2' }, date: day('2026-12-24') }, { target: { userId: trainer.id }, date: day('2026-12-26') }],
      {
        name: 'Сила пальцев',
        date: null,
        note: 'Разминка 15 минут',
        exercises: [
          { exerciseId: exercises.pullups.id, note: '+5 кг', timer: null, target: { sets: 3, reps: 5, weightKg: 10 } },
          { exerciseId: exercises.hangs.id, note: null, timer, target: null },
        ],
      },
    );
  });

  it('копиям можно дать новое название', async () => {
    await workoutsService.copy(trainer, 'workout-1', [{ date: null, target: { type: 'SELF' } }], 'Сила пальцев 6а–6б');
    expect(workouts.createCopies).toHaveBeenCalledWith(trainer.id, expect.anything(), expect.objectContaining({ name: 'Сила пальцев 6а–6б' }));
  });

  it('несуществующую тренировку скопировать нельзя — 404', async () => {
    workouts.findMeta.mockResolvedValue(null as never);
    expect(await status(workoutsService.copy(trainer, 'workout-1', [{ date: null, target: { type: 'SELF' } }]))).toBe(404);
  });

  it('если хоть одна цель недоступна — не создаётся ни одной копии', async () => {
    groups.findWithMembers.mockResolvedValue({ id: 'group-x', trainerId: 'other-trainer' } as never);
    expect(await status(workoutsService.copy(trainer, 'workout-1', [
      { date: null, target: { type: 'SELF' } },
      { date: null, target: { type: 'GROUP', groupId: 'group-x' } },
    ]))).toBe(403);
    expect(workouts.createCopies).not.toHaveBeenCalled();
  });

  it('скопировать может только автор: ученику 403, постороннему 404', async () => {
    const copy = () => status(workoutsService.copy(climber, 'workout-1', [{ date: null, target: { type: 'SELF' } }]));
    expect(await copy()).toBe(403);
    workouts.findVisible.mockResolvedValue(null as never);
    expect(await copy()).toBe(404);
    expect(workouts.createCopies).not.toHaveBeenCalled();
  });

  it('упражнение, переведённое на таймер после сохранения, копируется без таймера, а не ломает копирование', async () => {
    workouts.findVisible.mockResolvedValue({ ...source, exercises: [{ ...source.exercises[1], workSeconds: null }] } as never);
    expect(await status(workoutsService.copy(trainer, 'workout-1', [{ date: null, target: { type: 'SELF' } }]))).toBe('ok');
    expect(workouts.createCopies).toHaveBeenCalledWith(trainer.id, expect.anything(), expect.objectContaining({
      exercises: [{ exerciseId: exercises.hangs.id, note: null, timer: null, target: null }],
    }));
  });

  it('упражнение, ставшее недоступным автору, — 400', async () => {
    workouts.findUsableExercises.mockResolvedValue([exercises.pullups] as never);
    expect(await status(workoutsService.copy(trainer, 'workout-1', [{ date: null, target: { type: 'SELF' } }]))).toBe(400);
  });
});
