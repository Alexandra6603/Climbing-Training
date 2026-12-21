-- Личные нормативы: userId = владелец, null — общий каталог.
ALTER TABLE "Standard" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "userId" TEXT;

CREATE INDEX "Standard_userId_idx" ON "Standard"("userId");

ALTER TABLE "Standard" ADD CONSTRAINT "Standard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Удаление личного норматива удаляет и его результаты.
ALTER TABLE "StandardAttemptValue" DROP CONSTRAINT "StandardAttemptValue_standardId_fkey";
ALTER TABLE "StandardAttemptValue" ADD CONSTRAINT "StandardAttemptValue_standardId_fkey" FOREIGN KEY ("standardId") REFERENCES "Standard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
