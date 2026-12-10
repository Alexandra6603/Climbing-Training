ALTER TABLE "Exercise"
    ADD COLUMN "format" TEXT NOT NULL DEFAULT 'REPS',
    ADD COLUMN "withWeight" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "reps" INTEGER,
    ADD COLUMN "userId" TEXT;

UPDATE "Exercise" SET "format" = 'TIMER' WHERE "workSeconds" IS NOT NULL;
UPDATE "Exercise" SET "withWeight" = true WHERE "loadPercent" IS NOT NULL;

ALTER TABLE "Exercise"
    ADD CONSTRAINT "Exercise_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "Exercise_userId_idx" ON "Exercise"("userId");
