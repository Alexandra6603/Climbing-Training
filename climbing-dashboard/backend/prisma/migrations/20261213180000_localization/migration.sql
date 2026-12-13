-- Язык пользователя и английские тексты каталога (упражнения и нормативы).
ALTER TABLE "User" ADD COLUMN "language" TEXT;
ALTER TABLE "User" ADD CONSTRAINT "User_language_check" CHECK ("language" IS NULL OR "language" IN ('ru', 'en'));

ALTER TABLE "Standard" ADD COLUMN "nameEn" TEXT;

ALTER TABLE "Exercise" ADD COLUMN "nameEn" TEXT;
ALTER TABLE "Exercise" ADD COLUMN "descriptionEn" TEXT;
ALTER TABLE "Exercise" ADD COLUMN "repetitionsEn" TEXT;
ALTER TABLE "Exercise" ADD COLUMN "footSupportEn" TEXT;
