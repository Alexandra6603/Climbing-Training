import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../repositories/standards.repository.js', () => ({
  standardsRepository: {
    getStandardsAttempts: vi.fn(),
    getStandards: vi.fn(),
    findAccessibleStandard: vi.fn(),
    findOwnStandard: vi.fn(),
    countOwnStandards: vi.fn(),
    countStandardValues: vi.fn(),
    createStandard: vi.fn(),
    updateStandard: vi.fn(),
    deleteStandard: vi.fn(),
    findLatestAttempt: vi.fn(),
    createAttempt: vi.fn(),
    createHistoryAttempts: vi.fn(),
    findManualAttempt: vi.fn(),
    replaceHistoryAttempt: vi.fn(),
    deleteAttempt: vi.fn(),
  },
}));
vi.mock('../repositories/groups.repository.js', () => ({
  groupsRepository: { isStudentOf: vi.fn() },
}));

const { standardsService } = await import('./standards.service.js');
const { standardsRepository } = await import('../repositories/standards.repository.js');
const { groupsRepository } = await import('../repositories/groups.repository.js');

const attempts = vi.mocked(standardsRepository.getStandardsAttempts);
const isStudentOf = vi.mocked(groupsRepository.isStudentOf);
const trainer = { id: 'trainer', profileType: 'TRAINER' };

const status = (promise: Promise<unknown>) =>
  promise.then(() => 200, (error: { status?: number }) => error.status ?? 500);

describe('нормативы ученика для тренера', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    attempts.mockResolvedValue([]);
  });

  it('тренер видит нормативы своего ученика', async () => {
    isStudentOf.mockResolvedValue(true);
    expect(await status(standardsService.getStudentAttempts(trainer, 'student'))).toBe(200);
    expect(isStudentOf).toHaveBeenCalledWith('trainer', 'student');
    expect(attempts).toHaveBeenCalledWith('student');
  });

  it('чужой ученик — 403', async () => {
    isStudentOf.mockResolvedValue(false);
    expect(await status(standardsService.getStudentAttempts(trainer, 'stranger'))).toBe(403);
    expect(attempts).not.toHaveBeenCalled();
  });

  it('скалолаз не может смотреть чужие нормативы', async () => {
    isStudentOf.mockResolvedValue(true);
    expect(await status(standardsService.getStudentAttempts({ id: 'climber', profileType: 'CLIMBER' }, 'other'))).toBe(403);
    expect(attempts).not.toHaveBeenCalled();
  });
});

describe('история нормативов задним числом', () => {
  const repo = vi.mocked(standardsRepository);
  const created = (date: Date, values: { standardId: string; value: number }[]) => ({
    id: 'a1', date, status: 'completed', source: 'manual',
    values: values.map((item) => ({ ...item, standard: { unit: item.standardId === 'pullUp' ? 'rep' : 'kg' } })),
  });

  beforeEach(() => {
    vi.clearAllMocks();
    repo.getStandards.mockResolvedValue([
      { id: 'pullUp', name: 'Подтягивания', nameEn: null, unit: 'rep', userId: null, createdAt: new Date() },
      { id: 'deadHangLeft', name: 'Вис Л', nameEn: null, unit: 'kg', userId: null, createdAt: new Date() },
    ]);
    repo.createHistoryAttempts.mockImplementation(async (_user, entries) => entries.map((e) => created(e.date, e.values)) as never);
  });

  it('сохраняет несколько прошлых сдач с датой и значениями в базовых единицах', async () => {
    const result = await standardsService.addHistory('u1', [
      { date: '2024-03-10', values: { pullUp: 8, deadHangLeft: 22.5 } },
      { date: '2023-09-01', values: { pullUp: 5 } },
    ]);
    const [, entries] = repo.createHistoryAttempts.mock.calls[0];
    expect(entries[0].date.toISOString()).toBe('2024-03-10T12:00:00.000Z');
    expect(entries[0].values).toEqual([{ standardId: 'pullUp', value: 8 }, { standardId: 'deadHangLeft', value: 22500 }]);
    expect(result[0]).toMatchObject({ source: 'manual', status: 'completed', values: { pullUp: 8, deadHangLeft: 22.5 } });
  });

  it.each([
    ['будущая дата', [{ date: '2999-01-01', values: { pullUp: 1 } }]],
    ['несуществующая дата', [{ date: '2024-02-30', values: { pullUp: 1 } }]],
    ['без значений', [{ date: '2024-01-01', values: {} }]],
    ['чужой норматив', [{ date: '2024-01-01', values: { unknown: 1 } }]],
    ['дробные повторы', [{ date: '2024-01-01', values: { pullUp: 1.5 } }]],
    ['пустой список', []],
  ])('отклоняет: %s', async (_name, entries) => {
    expect(await status(standardsService.addHistory('u1', entries))).toBe(400);
    expect(repo.createHistoryAttempts).not.toHaveBeenCalled();
  });

  it('править и удалять можно только свою сдачу из истории', async () => {
    repo.findManualAttempt.mockResolvedValue(null);
    expect(await status(standardsService.updateHistory('u1', 'app-attempt', { date: '2024-01-01', values: { pullUp: 3 } }))).toBe(404);
    expect(await status(standardsService.deleteHistory('u1', 'app-attempt'))).toBe(404);
    expect(repo.replaceHistoryAttempt).not.toHaveBeenCalled();
    expect(repo.deleteAttempt).not.toHaveBeenCalled();
    expect(repo.findManualAttempt).toHaveBeenCalledWith('app-attempt', 'u1');
  });

  it('по чужому личному нормативу историю не внести', async () => {
    expect(await status(standardsService.addHistory('u1', [{ date: '2024-01-01', values: { someoneElses: 5 } }]))).toBe(400);
    expect(repo.getStandards).toHaveBeenCalledWith('u1');
  });
});

describe('личные нормативы', () => {
  const repo = vi.mocked(standardsRepository);
  const row = (overrides: Record<string, unknown>) =>
    ({ id: 'x', name: 'X', nameEn: null, unit: 'kg', userId: null, createdAt: new Date(), ...overrides }) as never;

  beforeEach(() => {
    vi.clearAllMocks();
    repo.getStandards.mockResolvedValue([
      row({ id: 'pullUp', name: 'Подтягивания', nameEn: 'Pull-ups', unit: 'rep' }),
      row({ id: 'mine', name: 'Вис на мизере', unit: 'sec', userId: 'u1' }),
    ]);
    repo.countOwnStandards.mockResolvedValue(1);
    repo.createStandard.mockImplementation(async (userId, data) => row({ id: 'new', userId, ...data }));
    repo.updateStandard.mockImplementation(async (id, data) => row({ id, userId: 'u1', ...data }));
  });

  it('отдаёт каталог и свои нормативы с признаком own', async () => {
    expect(await standardsService.getStandards('u1')).toEqual([
      { id: 'pullUp', name: 'Подтягивания', nameEn: 'Pull-ups', unit: 'rep', own: false },
      { id: 'mine', name: 'Вис на мизере', nameEn: null, unit: 'sec', own: true },
    ]);
  });

  it('создаёт личный норматив любому пользователю, в том числе тренеру', async () => {
    const created = await standardsService.createStandard('trainer', { name: '  Кампус   1-4-7 ', unit: 'rep' });
    expect(repo.createStandard).toHaveBeenCalledWith('trainer', { name: 'Кампус 1-4-7', unit: 'rep' });
    expect(created).toMatchObject({ id: 'new', own: true });
  });

  it.each([
    ['пустое название', { name: '  ', unit: 'kg' }, 400],
    ['длинное название', { name: 'а'.repeat(61), unit: 'kg' }, 400],
    ['неизвестная единица', { name: 'Бег', unit: 'km' }, 400],
    ['совпадает с каталогом по-английски', { name: 'pull-ups', unit: 'rep' }, 409],
    ['совпадает со своим', { name: 'ВИС НА МИЗЕРЕ', unit: 'sec' }, 409],
  ])('не создаёт: %s', async (_name, input, code) => {
    expect(await status(standardsService.createStandard('u1', input))).toBe(code);
    expect(repo.createStandard).not.toHaveBeenCalled();
  });

  it('не больше 50 своих нормативов', async () => {
    repo.countOwnStandards.mockResolvedValue(50);
    expect(await status(standardsService.createStandard('u1', { name: 'Новый', unit: 'kg' }))).toBe(400);
  });

  it('каталог и чужие нормативы не меняются и не удаляются', async () => {
    repo.findOwnStandard.mockResolvedValue(null);
    expect(await status(standardsService.updateStandard('u1', 'pullUp', { name: 'Мои подтягивания', unit: 'rep' }))).toBe(404);
    expect(await status(standardsService.deleteStandard('u1', 'pullUp'))).toBe(404);
    expect(repo.updateStandard).not.toHaveBeenCalled();
    expect(repo.deleteStandard).not.toHaveBeenCalled();
  });

  it('переименовать свой можно, а единицу — только пока нет результатов', async () => {
    repo.findOwnStandard.mockResolvedValue(row({ id: 'mine', name: 'Вис на мизере', unit: 'sec', userId: 'u1' }));
    expect(await standardsService.updateStandard('u1', 'mine', { name: 'Вис на мизере', unit: 'sec' })).toMatchObject({ name: 'Вис на мизере' });

    repo.countStandardValues.mockResolvedValue(3);
    expect(await status(standardsService.updateStandard('u1', 'mine', { name: 'Вис на мизере', unit: 'kg' }))).toBe(409);

    repo.countStandardValues.mockResolvedValue(0);
    expect(await status(standardsService.updateStandard('u1', 'mine', { name: 'Вис на мизере', unit: 'kg' }))).toBe(200);
  });

  it('удаляет свой норматив', async () => {
    repo.findOwnStandard.mockResolvedValue(row({ id: 'mine', userId: 'u1' }));
    await standardsService.deleteStandard('u1', 'mine');
    expect(repo.deleteStandard).toHaveBeenCalledWith('mine', 'u1');
  });

  it('попытку по чужому нормативу не создать', async () => {
    repo.findAccessibleStandard.mockResolvedValue(null);
    expect(await standardsService.createStandardsAttempt('u1', 'someoneElses', 5)).toEqual({ created: false, nextAvailableDate: null });
    expect(repo.findAccessibleStandard).toHaveBeenCalledWith('someoneElses', 'u1');
    expect(repo.createAttempt).not.toHaveBeenCalled();
  });

  it('тренер видит личные нормативы своего ученика, чужой — нет', async () => {
    isStudentOf.mockResolvedValue(true);
    expect(await standardsService.getStudentStandards(trainer, 'student')).toHaveLength(2);
    expect(repo.getStandards).toHaveBeenCalledWith('student');
    isStudentOf.mockResolvedValue(false);
    expect(await status(standardsService.getStudentStandards(trainer, 'stranger'))).toBe(403);
  });
});
