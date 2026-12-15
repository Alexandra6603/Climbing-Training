-- Вес, с которым выполнили упражнение; текст заметки теперь необязателен, если указан вес.
ALTER TABLE "WorkoutExerciseNote" ADD COLUMN     "weightKg" DOUBLE PRECISION;
