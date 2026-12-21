import { groupsRepository } from '../repositories/groups.repository.js';
import { requireOwnLevels } from './levels.service.js';
import { badRequest, forbidden, notFound } from '../http/errors.js';

const groupNotFound = () => notFound('Группа не найдена.');

async function requireCoachedGroup(trainerId: string, groupId: string) {
  const group = await groupsRepository.findWithMembers(groupId);
  if (!group) throw groupNotFound();
  if (group.trainerId !== trainerId) throw forbidden('Управлять группой может только её тренер.');
  return group;
}

export const groupsService = {
  async list(userId: string) {
    const [coached, joined] = await Promise.all([
      groupsRepository.listCoached(userId),
      groupsRepository.listJoined(userId),
    ]);
    return {
      coached: coached.map(({ _count, members, ...group }) => ({
        ...group,
        memberCount: _count.members,
        members: members.map(({ user }) => user),
      })),
      joined: joined.map(({ _count, inviteCode: _inviteCode, ...group }) => ({ ...group, memberCount: _count.members })),
    };
  },

  /** Тренер видит участников и код приглашения, участник — только саму группу и тренера. */
  async get(userId: string, groupId: string) {
    const group = await groupsRepository.findWithMembers(groupId);
    if (!group) throw groupNotFound();

    const isTrainer = group.trainerId === userId;
    const isMember = group.members.some((member) => member.userId === userId);
    if (!isTrainer && !isMember) throw groupNotFound();

    const members = group.members.map(({ user, joinedAt }) => ({ ...user, joinedAt }));
    if (isTrainer) return { ...group, members, role: 'TRAINER' as const };

    const { inviteCode: _inviteCode, members: _members, ...visible } = group;
    return { ...visible, memberCount: members.length, role: 'MEMBER' as const };
  },

  create(trainerId: string, name: string) {
    return groupsRepository.create(trainerId, name);
  },

  async rename(trainerId: string, groupId: string, name: string) {
    await requireCoachedGroup(trainerId, groupId);
    return groupsRepository.rename(groupId, name);
  },

  /** Уровень группы — из справочника её тренера; null — без уровня. */
  async setLevel(trainerId: string, groupId: string, levelId: string | null) {
    await requireCoachedGroup(trainerId, groupId);
    if (levelId) await requireOwnLevels(trainerId, [levelId]);
    return groupsRepository.setLevel(groupId, levelId);
  },

  async regenerateInvite(trainerId: string, groupId: string) {
    await requireCoachedGroup(trainerId, groupId);
    return groupsRepository.regenerateInvite(groupId);
  },

  async delete(trainerId: string, groupId: string) {
    await requireCoachedGroup(trainerId, groupId);
    await groupsRepository.delete(groupId);
  },

  /** Тренер может убрать любого участника, скалолаз — только выйти сам. */
  async removeMember(actorId: string, groupId: string, memberId: string) {
    const group = await groupsRepository.findWithMembers(groupId);
    if (!group) throw groupNotFound();
    const isTrainer = group.trainerId === actorId;
    if (!isTrainer && actorId !== memberId) throw forbidden();
    if (!isTrainer && !group.members.some(({ userId }) => userId === actorId)) throw groupNotFound();

    const result = await groupsRepository.removeMember(groupId, memberId);
    if (result.count === 0) throw notFound('Участник не найден.');
  },

  async previewInvite(userId: string, inviteCode: string) {
    const group = await groupsRepository.findByInvite(inviteCode);
    if (!group) throw notFound('Приглашение недействительно. Попросите у тренера новую ссылку.');
    return {
      group: { id: group.id, name: group.name, memberCount: group._count.members },
      trainer: group.trainer,
      alreadyMember: await groupsRepository.isMember(group.id, userId),
      isOwnGroup: group.trainerId === userId,
    };
  },

  async join(userId: string, inviteCode: string) {
    const group = await groupsRepository.findByInvite(inviteCode);
    if (!group) throw notFound('Приглашение недействительно. Попросите у тренера новую ссылку.');
    if (group.trainerId === userId) throw badRequest('Это ваша группа — вы в ней тренер.');
    await groupsRepository.addMember(group.id, userId);
    return { id: group.id, name: group.name };
  },
};
