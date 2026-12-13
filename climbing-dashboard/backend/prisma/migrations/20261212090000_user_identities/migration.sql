-- Способы входа выносятся из User в отдельную таблицу: у пользователя может быть Telegram, почта с паролем и т.д.
CREATE TABLE "UserIdentity" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "passwordHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserIdentity_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UserIdentity_provider_providerId_key" ON "UserIdentity"("provider", "providerId");
CREATE INDEX "UserIdentity_userId_idx" ON "UserIdentity"("userId");

ALTER TABLE "UserIdentity"
    ADD CONSTRAINT "UserIdentity_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Хеш пароля есть ровно у входа по паролю.
ALTER TABLE "UserIdentity" ADD CONSTRAINT "UserIdentity_password_hash_check"
    CHECK (("provider" = 'password') = ("passwordHash" IS NOT NULL));

-- Переносим существующие Telegram-аккаунты (включая локальные dev-аккаунты).
INSERT INTO "UserIdentity" ("id", "userId", "provider", "providerId")
SELECT 'tg_' || "id", "id", 'telegram', "telegramId" FROM "User";

DROP INDEX "User_telegramId_key";
ALTER TABLE "User" DROP COLUMN "telegramId";
