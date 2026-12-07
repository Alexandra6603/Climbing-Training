CREATE TABLE "Exercise" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "workSeconds" INTEGER,
    "restSeconds" INTEGER,
    "cycles" INTEGER,
    "sets" INTEGER,
    "restBetweenSets" INTEGER,
    "restBetweenSetsMax" INTEGER,
    "repetitions" TEXT,
    "loadPercent" INTEGER,
    "loadStandardLeft" TEXT,
    "loadStandardRight" TEXT,
    "edgeSizeMm" TEXT,
    "footSupport" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Exercise_loadStandardLeft_fkey" FOREIGN KEY ("loadStandardLeft") REFERENCES "Standard"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Exercise_loadStandardRight_fkey" FOREIGN KEY ("loadStandardRight") REFERENCES "Standard"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "Exercise_category_sortOrder_idx" ON "Exercise"("category", "sortOrder");
