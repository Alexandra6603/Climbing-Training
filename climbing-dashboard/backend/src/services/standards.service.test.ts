import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../repositories/standards.repository.js', () => ({
  standardsRepository: { getStandardsAttempts: vi.fn() },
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
