-- AlterTable
ALTER TABLE "WorkoutExercise" ADD COLUMN     "cycles" INTEGER,
ADD COLUMN     "prepSeconds" INTEGER,
ADD COLUMN     "restBetweenSets" INTEGER,
ADD COLUMN     "restSeconds" INTEGER,
ADD COLUMN     "sets" INTEGER,
ADD COLUMN     "workSeconds" INTEGER;

-- CreateTable
CREATE TABLE "WorkoutExerciseNote" (
    "id" TEXT NOT NULL,
    "workoutExerciseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkoutExerciseNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WorkoutExerciseNote_workoutExerciseId_date_idx" ON "WorkoutExerciseNote"("workoutExerciseId", "date");

-- CreateIndex
CREATE INDEX "WorkoutExerciseNote_userId_idx" ON "WorkoutExerciseNote"("userId");

-- AddForeignKey
ALTER TABLE "WorkoutExerciseNote" ADD CONSTRAINT "WorkoutExerciseNote_workoutExerciseId_fkey" FOREIGN KEY ("workoutExerciseId") REFERENCES "WorkoutExercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutExerciseNote" ADD CONSTRAINT "WorkoutExerciseNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

