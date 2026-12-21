-- Источник сдачи: app — в приложении, manual — история, внесённая задним числом.
ALTER TABLE "StandardsAttempt" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'app';
