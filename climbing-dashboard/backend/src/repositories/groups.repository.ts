import { randomBytes } from 'node:crypto';
import { prisma } from '../db/prisma.js';

export const personSelect = {
  id: true,
  firstName: true,
  lastName: true,
  username: true,
  photoUrl: true,
} as const;

/** Код для ссылки t.me/<бот>?startapp=join_<код>: только символы, которые Telegram пропускает в start_param. */
export const newInviteCode = () => randomBytes(9).toString('base64url');

export const groupsRepository = {
  listCoached(trainerId: string) {
    return prisma.group.findMany({
      where: { trainerId },
      include: {
        _count: { select: { members: true } },
        members: { select: { user: { select: personSelect } }, orderBy: { joinedAt: 'asc' } },
      },
      orderBy: { createdAt: 'asc' },
    });
  },

  listJoined(userId: string) {
    return prisma.group.findMany({
      where: { members: { some: { userId } } },
      include: { trainer: { select: personSelect }, _count: { select: { members: true } } },
      orderBy: { createdAt: 'asc' },
    });
  },

  findWithMembers(groupId: string) {
    return prisma.group.findUnique({
      where: { id: groupId },
      include: {
        trainer: { select: personSelect },
        members: { include: { user: { select: personSelect } }, orderBy: { joinedAt: 'asc' } },
      },
    });
  },

  findByInvite(inviteCode: string) {
    return prisma.group.findUnique({
      where: { inviteCode },
      include: { trainer: { select: personSelect }, _count: { select: { members: true } } },
    });
  },

  create(trainerId: string, name: string) {
    return prisma.group.create({ data: { trainerId, name, inviteCode: newInviteCode() } });
  },

  rename(groupId: string, name: string) {
    return prisma.group.update({ where: { id: groupId }, data: { name } });
  },

  setLevel(groupId: string, levelId: string | null) {
    return prisma.group.update({ where: { id: groupId }, data: { levelId } });
  },

  regenerateInvite(groupId: string) {
    return prisma.group.update({ where: { id: groupId }, data: { inviteCode: newInviteCode() } });
  },

  delete(groupId: string) {
    return prisma.group.delete({ where: { id: groupId } });
  },

  addMember(groupId: string, userId: string) {
    return prisma.groupMember.upsert({
      where: { groupId_userId: { groupId, userId } },
      create: { groupId, userId },
      update: {},
    });
  },

  removeMember(groupId: string, userId: string) {
    return prisma.groupMember.deleteMany({ where: { groupId, userId } });
  },

  isMember(groupId: string, userId: string) {
    return prisma.groupMember.findUnique({ where: { groupId_userId: { groupId, userId } } }).then(Boolean);
  },

  /** Состоит ли скалолаз хотя бы в одной группе этого тренера. */
  isStudentOf(trainerId: string, userId: string) {
    return prisma.groupMember
      .findFirst({ where: { userId, group: { trainerId } }, select: { userId: true } })
      .then(Boolean);
  },
};
