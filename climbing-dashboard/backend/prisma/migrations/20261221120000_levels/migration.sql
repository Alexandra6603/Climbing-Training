-- Уровни сложности тренера, отметки упражнений по уровням и уровень группы.
-- AlterTable
ALTER TABLE "Group" ADD COLUMN     "levelId" TEXT;

-- CreateTable
CREATE TABLE "Level" (
    "id" TEXT NOT NULL,
    "trainerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Level_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseLevel" (
    "exerciseId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,

    CONSTRAINT "ExerciseLevel_pkey" PRIMARY KEY ("exerciseId","levelId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Level_trainerId_name_key" ON "Level"("trainerId", "name");

-- CreateIndex
CREATE INDEX "ExerciseLevel_levelId_idx" ON "ExerciseLevel"("levelId");

-- AddForeignKey
ALTER TABLE "Group" ADD CONSTRAINT "Group_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "Level"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Level" ADD CONSTRAINT "Level_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseLevel" ADD CONSTRAINT "ExerciseLevel_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseLevel" ADD CONSTRAINT "ExerciseLevel_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "Level"("id") ON DELETE CASCADE ON UPDATE CASCADE;

