-- FIN-01 QT-48b: one row for each finished run of the administration command. The unique index on
-- the document is what lets a signed document be used once, also when two runs start together.

-- CreateTable
CREATE TABLE "admin_command_runs" (
    "id" TEXT NOT NULL,
    "documentNo" TEXT NOT NULL,
    "documentKey" TEXT NOT NULL,
    "documentDate" DATE NOT NULL,
    "signedBy" TEXT NOT NULL,
    "runBy" TEXT NOT NULL,
    "job" VARCHAR(50) NOT NULL,
    "targetUserId" TEXT NOT NULL,
    "companyIds" TEXT[],
    "finishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_command_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "admin_command_runs_documentKey_key" ON "admin_command_runs"("documentKey");

-- CreateIndex
CREATE INDEX "admin_command_runs_targetUserId_idx" ON "admin_command_runs"("targetUserId");

-- AddForeignKey
ALTER TABLE "admin_command_runs" ADD CONSTRAINT "admin_command_runs_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
