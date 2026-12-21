import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { levelsService, MAX_LEVELS } from './levels.service.js';
import { groupsService } from './groups.service.js';
import { levelsRepository } from '../repositories/levels.repository.js';
import { exercisesRepository } from '../repositories/exercises.repository.js';
import { groupsRepository } from '../repositories/groups.repository.js';

vi.mock('../repositories/levels.repository.js', () => ({
  levelsRepository: {
    list: vi.fn(),
    find: vi.fn(),
    countOwned: vi.fn(),
    create: vi.fn(),
    rename: vi.fn(),
    delete: vi.fn(),
    setExerciseLevels: vi.fn(),
  },
}));
vi.mock('../repositories/exercises.repository.js', () => ({ exercisesRepository: { findVisible: vi.fn() } }));
vi.mock('../repositories/groups.repository.js', () => ({ groupsRepository: { findWithMembers: vi.fn(), setLevel: vi.fn() } }));

const levels = vi.mocked(levelsRepository);
const exercises = vi.mocked(exercisesRepository);
const groups = vi.mocked(groupsRepository);

const trainer = 'trainer-1';
const otherTrainer = 'trainer-2';
const ownLevels = new Set(['level-6a', 'level-6b']);

const status = (promise: Promise<unknown>) =>
  promise.then(() => 'ok', (error: { status?: number }) => error.status);
const uniqueError = () => new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'test' });

beforeEach(() => {
  vi.clearAllMocks();
  levels.list.mockResolvedValue([] as never);
  levels.find.mockImplementation((async (id: string) => (ownLevels.has(id) ? { id, trainerId: trainer } : { id, trainerId: otherTrainer })) as never);
  levels.countOwned.mockImplementation((async (_trainerId: string, ids: string[]) => ids.filter((id) => ownLevels.has(id)).length) as never);
  exercises.findVisible.mockResolvedValue({ id: 'ex-1' } as never);
  groups.findWithMembers.mockResolvedValue({ id: 'group-1', trainerId: trainer, members: [] } as never);
});

describe('справочник уровней', () => {
  it('одинаковое название у одного тренера — 409', async () => {
    levels.create.mockRejectedValue(uniqueError());
    expect(await status(levelsService.create(trainer, '6а–6б'))).toBe(409);
  });

  it(`не больше ${MAX_LEVELS} уровней`, async () => {
    levels.list.mockResolvedValue(Array.from({ length: MAX_LEVELS }, (_, i) => ({ id: `l${i}`, name: `${i}` })) as never);
    expect(await status(levelsService.create(trainer, 'ещё один'))).toBe(400);
    expect(levels.create).not.toHaveBeenCalled();
  });

  it('чужой уровень нельзя переименовать или удалить — 404', async () => {
    expect(await status(levelsService.rename(trainer, 'level-foreign', 'x'))).toBe(404);
    expect(await status(levelsService.delete(trainer, 'level-foreign'))).toBe(404);
    expect(levels.delete).not.toHaveBeenCalled();
  });

  it('свой уровень удаляется', async () => {
    expect(await status(levelsService.delete(trainer, 'level-6a'))).toBe('ok');
    expect(levels.delete).toHaveBeenCalledWith('level-6a');
  });
});

describe('отметки упражнений', () => {
  it('отмечает упражнение своими уровнями, повторы убирает', async () => {
    const result = await levelsService.setExerciseLevels(trainer, 'ex-1', ['level-6a', 'level-6b', 'level-6a']);
    expect(result).toEqual({ levelIds: ['level-6a', 'level-6b'] });
    expect(levels.setExerciseLevels).toHaveBeenCalledWith(trainer, 'ex-1', ['level-6a', 'level-6b']);
  });

  it('пустой список снимает все отметки тренера', async () => {
    await levelsService.setExerciseLevels(trainer, 'ex-1', []);
    expect(levels.setExerciseLevels).toHaveBeenCalledWith(trainer, 'ex-1', []);
  });

  it('чужой уровень — 400, ничего не меняется', async () => {
    expect(await status(levelsService.setExerciseLevels(trainer, 'ex-1', ['level-6a', 'level-foreign']))).toBe(400);
    expect(levels.setExerciseLevels).not.toHaveBeenCalled();
  });

  it('чужое личное упражнение — 404', async () => {
    exercises.findVisible.mockResolvedValue(null as never);
    expect(await status(levelsService.setExerciseLevels(trainer, 'ex-foreign', ['level-6a']))).toBe(404);
  });
});

describe('уровень группы', () => {
  it('тренер ставит группе свой уровень и может его снять', async () => {
    expect(await status(groupsService.setLevel(trainer, 'group-1', 'level-6a'))).toBe('ok');
    expect(groups.setLevel).toHaveBeenCalledWith('group-1', 'level-6a');
    expect(await status(groupsService.setLevel(trainer, 'group-1', null))).toBe('ok');
    expect(groups.setLevel).toHaveBeenLastCalledWith('group-1', null);
  });

  it('чужой уровень — 400, чужая группа — 403', async () => {
    expect(await status(groupsService.setLevel(trainer, 'group-1', 'level-foreign'))).toBe(400);
    groups.findWithMembers.mockResolvedValue({ id: 'group-1', trainerId: otherTrainer, members: [] } as never);
    expect(await status(groupsService.setLevel(trainer, 'group-1', 'level-6a'))).toBe(403);
    expect(groups.setLevel).not.toHaveBeenCalled();
  });
});
