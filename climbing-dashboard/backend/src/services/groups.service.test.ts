import { beforeEach, describe, expect, it, vi } from 'vitest';
import { groupsService } from './groups.service.js';
import { groupsRepository } from '../repositories/groups.repository.js';

vi.mock('../repositories/groups.repository.js', () => ({
  groupsRepository: {
    listCoached: vi.fn(),
    listJoined: vi.fn(),
    findWithMembers: vi.fn(),
    create: vi.fn(),
    rename: vi.fn(),
    regenerateInvite: vi.fn(),
    delete: vi.fn(),
    removeMember: vi.fn(),
    findByInvite: vi.fn(),
    isMember: vi.fn(),
    addMember: vi.fn(),
    isStudentOf: vi.fn(),
  },
}));

const repo = vi.mocked(groupsRepository);

const TRAINER = 'trainer-1';
const MEMBER = 'member-1';
const OTHER_MEMBER = 'member-2';
const STRANGER = 'stranger-1';

const person = (id: string) => ({ id, firstName: id, lastName: null, username: null, photoUrl: null });

const group = {
  id: 'group-1',
  name: 'Боулдер',
  trainerId: TRAINER,
  inviteCode: 'secret-invite',
  trainer: person(TRAINER),
  members: [MEMBER, OTHER_MEMBER].map((userId) => ({
    userId,
    groupId: 'group-1',
    joinedAt: new Date('2026-12-01'),
    user: person(userId),
  })),
};

const status = (promise: Promise<unknown>) =>
  promise.then(() => 'ok', (error: { status?: number }) => error.status);

beforeEach(() => {
  // Типы Prisma тут не важны: подсовываем ровно те поля, что читает сервис.
  repo.findWithMembers.mockResolvedValue(group as never);
  repo.removeMember.mockResolvedValue({ count: 1 } as never);
});

describe('groupsService.get', () => {
  it('тренер видит участников и код приглашения', async () => {
    const result = await groupsService.get(TRAINER, group.id);
    expect(result.role).toBe('TRAINER');
    expect(result).toHaveProperty('inviteCode', 'secret-invite');
    expect(result).toHaveProperty('members');
  });

  it('участник не видит код приглашения и список участников', async () => {
    const result = await groupsService.get(MEMBER, group.id);
    expect(result.role).toBe('MEMBER');
    expect(result).not.toHaveProperty('inviteCode');
    expect(result).not.toHaveProperty('members');
    expect(result).toHaveProperty('memberCount', 2);
  });

  it('посторонний получает 404, а не 403 — не раскрываем, что группа существует', async () => {
    expect(await status(groupsService.get(STRANGER, group.id))).toBe(404);
  });

  it('несуществующая группа — 404', async () => {
    repo.findWithMembers.mockResolvedValue(null);
    expect(await status(groupsService.get(TRAINER, 'missing'))).toBe(404);
  });
});

describe('groupsService.list', () => {
  it('не отдаёт код приглашения в группах, где пользователь — участник', async () => {
    repo.listCoached.mockResolvedValue([]);
    repo.listJoined.mockResolvedValue([{ ...group, _count: { members: 2 } }] as never);
    const { joined } = await groupsService.list(MEMBER);
    expect(joined[0]).not.toHaveProperty('inviteCode');
    expect(joined[0].memberCount).toBe(2);
  });
});

describe('управление группой доступно только тренеру', () => {
  const actions = {
    rename: (actor: string) => groupsService.rename(actor, group.id, 'Новое имя'),
    regenerateInvite: (actor: string) => groupsService.regenerateInvite(actor, group.id),
    delete: (actor: string) => groupsService.delete(actor, group.id),
  };

  for (const [name, run] of Object.entries(actions)) {
    it(`${name}: участник получает 403 и ничего не меняется`, async () => {
      expect(await status(run(MEMBER))).toBe(403);
      expect(repo[name as keyof typeof actions]).not.toHaveBeenCalled();
    });

    it(`${name}: тренер может`, async () => {
      expect(await status(run(TRAINER))).toBe('ok');
      expect(repo[name as keyof typeof actions]).toHaveBeenCalledWith(group.id, ...(name === 'rename' ? ['Новое имя'] : []));
    });
  }
});

describe('groupsService.removeMember', () => {
  it('тренер может убрать любого участника', async () => {
    await groupsService.removeMember(TRAINER, group.id, MEMBER);
    expect(repo.removeMember).toHaveBeenCalledWith(group.id, MEMBER);
  });

  it('участник может выйти сам', async () => {
    await groupsService.removeMember(MEMBER, group.id, MEMBER);
    expect(repo.removeMember).toHaveBeenCalledWith(group.id, MEMBER);
  });

  it('участник не может убрать другого участника', async () => {
    expect(await status(groupsService.removeMember(MEMBER, group.id, OTHER_MEMBER))).toBe(403);
    expect(repo.removeMember).not.toHaveBeenCalled();
  });

  it('посторонний не может «выйти» из чужой группы — 404', async () => {
    expect(await status(groupsService.removeMember(STRANGER, group.id, STRANGER))).toBe(404);
    expect(repo.removeMember).not.toHaveBeenCalled();
  });

  it('удаление того, кого нет в группе, — 404', async () => {
    repo.removeMember.mockResolvedValue({ count: 0 } as never);
    expect(await status(groupsService.removeMember(TRAINER, group.id, STRANGER))).toBe(404);
  });
});

describe('приглашения', () => {
  it('по недействительному коду нельзя вступить', async () => {
    repo.findByInvite.mockResolvedValue(null);
    expect(await status(groupsService.join(STRANGER, 'wrong'))).toBe(404);
    expect(repo.addMember).not.toHaveBeenCalled();
  });

  it('по действительному коду пользователь добавляется в группу', async () => {
    repo.findByInvite.mockResolvedValue({ ...group, _count: { members: 2 } } as never);
    expect(await groupsService.join(STRANGER, group.inviteCode)).toEqual({ id: group.id, name: group.name });
    expect(repo.addMember).toHaveBeenCalledWith(group.id, STRANGER);
  });

  it('превью приглашения не раскрывает участников и код', async () => {
    repo.findByInvite.mockResolvedValue({ ...group, _count: { members: 2 } } as never);
    repo.isMember.mockResolvedValue(false);
    const preview = await groupsService.previewInvite(STRANGER, group.inviteCode);
    expect(preview.group).toEqual({ id: group.id, name: group.name, memberCount: 2 });
    expect(JSON.stringify(preview)).not.toContain('secret-invite');
    expect(JSON.stringify(preview)).not.toContain(MEMBER);
  });
});

describe('groupsService.join', () => {
  beforeEach(() => {
    repo.findByInvite.mockResolvedValue({ ...group, _count: { members: 2 } } as never);
    repo.addMember.mockClear();
  });

  it('тренер может вступить в чужую группу', async () => {
    await expect(groupsService.join('other-trainer', group.inviteCode)).resolves.toEqual({ id: group.id, name: group.name });
    expect(repo.addMember).toHaveBeenCalledWith(group.id, 'other-trainer');
  });

  it('в свою группу тренер вступить не может', async () => {
    expect(await status(groupsService.join(TRAINER, group.inviteCode))).toBe(400);
    expect(repo.addMember).not.toHaveBeenCalled();
  });
});
