
import { prisma } from '../db/prisma.js';

export const standardsRepository = {
  /** Каталог, затем личные нормативы пользователя в порядке создания. */
  async getStandards(userId: string) {
    const [catalog, own] = await Promise.all([
      prisma.standard.findMany({ where: { userId: null } }),
      prisma.standard.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    ]);
    return [...catalog, ...own];
  },

  /** Норматив, по которому пользователь может вносить результаты: из каталога или свой. */
  findAccessibleStandard(id: string, userId: string) {
    return prisma.standard.findFirst({ where: { id, OR: [{ userId: null }, { userId }] } });
  },

  findOwnStandard(id: string, userId: string) {
    return prisma.standard.findFirst({ where: { id, userId } });
  },

  countOwnStandards(userId: string) {
    return prisma.standard.count({ where: { userId } });
  },

  countStandardValues(standardId: string) {
    return prisma.standardAttemptValue.count({ where: { standardId } });
  },

  createStandard(userId: string, data: { name: string; unit: string }) {
    return prisma.standard.create({ data: { ...data, userId } });
  },

  updateStandard(id: string, data: { name: string; unit: string }) {
    return prisma.standard.update({ where: { id }, data });
  },

  /** Результаты по нормативу удаляются каскадом, а сдачи владельца, где больше ничего не осталось, — вместе с ними. */
  deleteStandard(id: string, userId: string) {
    return prisma.$transaction([
      prisma.standard.delete({ where: { id } }),
      prisma.standardsAttempt.deleteMany({ where: { userId, values: { none: {} } } }),
    ]);
  },

  getStandardsAttempts(userId: string) {
    return prisma.standardsAttempt.findMany({
      where: { userId },
      orderBy: {
        date: 'desc',
      },
      include: {
        values: { include: { standard: true } },
      },
    });
  },

  createAttempt(userId: string, standardId: string, value: number) {
    return prisma.standardsAttempt.create({
      data: {
        date: new Date(),
        status: 'inProgress',
        userId,
        values: {
          create: {
            standard: {
              connect: { id: standardId },
            },
            value,
          },
        },
      },
      include: {
        values: { include: { standard: true } },
      },
    });
  },

  /** Последняя сдача в приложении: история, внесённая задним числом, на правило «раз в 3 месяца» не влияет. */
  findLatestAttempt(userId: string) {
    return prisma.standardsAttempt.findFirst({
      where: { userId, source: 'app' },
      orderBy: {
        date: 'desc',
      },
    });
  },

  findUniqueAttempt(attemptId: string, userId: string) {
    return prisma.standardsAttempt.findUnique({
      where: { id: attemptId, userId },
    });
  },

  saveAttemptValue(attemptId: string, standardId: string, value: number) {
    return prisma.standardAttemptValue.upsert({
      where: {
        attemptId_standardId: {
          attemptId,
          standardId,
        },
      },
      create: {
        attemptId,
        standardId,
        value,
      },
      update: {
        value,
      },
    });
  },

  updatedAttempt(attemptId: string) {
    return prisma.standardsAttempt.findUniqueOrThrow({
      where: { id: attemptId },
      include: { values: { include: { standard: true } } },
    });
  },

  completeAttempt(attemptId: string) {
    return prisma.standardsAttempt.update({
      where: { id: attemptId },
      data: { status: 'completed' },
      include: { values: { include: { standard: true } } },
    });
  },

  deleteLatestAttempt(latestAttemptId: string) {
    return prisma.$transaction(async (tx) => {
      await tx.standardAttemptValue.deleteMany({
        where: {
          attemptId: latestAttemptId,
        },
      });

      await tx.standardsAttempt.delete({
        where: {
          id: latestAttemptId,
        },
      });
    });
  },

  /** Прошлые сдачи одним запросом: каждая сразу завершена и помечена как manual. */
  createHistoryAttempts(userId: string, entries: { date: Date; values: { standardId: string; value: number }[] }[]) {
    return prisma.$transaction(entries.map((entry) => prisma.standardsAttempt.create({
      data: {
        date: entry.date,
        status: 'completed',
        source: 'manual',
        userId,
        values: { create: entry.values },
      },
      include: { values: { include: { standard: true } } },
    })));
  },

  findManualAttempt(attemptId: string, userId: string) {
    return prisma.standardsAttempt.findFirst({ where: { id: attemptId, userId, source: 'manual' } });
  },

  /** Заменяет дату и все значения прошлой сдачи. */
  replaceHistoryAttempt(attemptId: string, date: Date, values: { standardId: string; value: number }[]) {
    return prisma.$transaction(async (tx) => {
      await tx.standardAttemptValue.deleteMany({ where: { attemptId } });
      return tx.standardsAttempt.update({
        where: { id: attemptId },
        data: { date, values: { create: values } },
        include: { values: { include: { standard: true } } },
      });
    });
  },

  deleteAttempt(attemptId: string) {
    return prisma.$transaction([
      prisma.standardAttemptValue.deleteMany({ where: { attemptId } }),
      prisma.standardsAttempt.delete({ where: { id: attemptId } }),
    ]);
  },
};
