ALTER TABLE "UserIdentity" ADD COLUMN "verifiedAt" TIMESTAMP(3);

CREATE TABLE "EmailToken" (
    "tokenHash" TEXT NOT NULL,
    "identityId" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmailToken_pkey" PRIMARY KEY ("tokenHash")
);

CREATE INDEX "EmailToken_identityId_purpose_idx" ON "EmailToken"("identityId", "purpose");
CREATE INDEX "EmailToken_expiresAt_idx" ON "EmailToken"("expiresAt");

ALTER TABLE "EmailToken"
    ADD CONSTRAINT "EmailToken_identityId_fkey"
    FOREIGN KEY ("identityId") REFERENCES "UserIdentity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EmailToken" ADD CONSTRAINT "EmailToken_purpose_check"
    CHECK ("purpose" IN ('VERIFY_EMAIL', 'RESET_PASSWORD'));
