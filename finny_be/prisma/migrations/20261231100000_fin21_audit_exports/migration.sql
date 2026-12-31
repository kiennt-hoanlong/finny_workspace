-- FIN-21 UC-04, "Xuất Excel" of the screen "Nhật ký truy cập": one row for each export asked for.
-- A new table and a new enum only: no table the release before this one reads or writes changes,
-- so that release keeps running.
CREATE TYPE "AuditExportStatus" AS ENUM ('PENDING', 'RUNNING', 'READY', 'FAILED');

CREATE TABLE "audit_exports" (
    "id" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "filter" JSONB NOT NULL,
    "upToSeq" INTEGER NOT NULL,
    "status" "AuditExportStatus" NOT NULL DEFAULT 'PENDING',
    "rowCount" INTEGER,
    "storageKey" TEXT,
    "fileName" VARCHAR(120),
    "idempotencyKey" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "heartbeatAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),

    CONSTRAINT "audit_exports_pkey" PRIMARY KEY ("id")
);

-- A key sent again answers the export the first request made.
CREATE UNIQUE INDEX "audit_exports_requestedById_idempotencyKey_key" ON "audit_exports"("requestedById", "idempotencyKey");

-- The next export to write, and the exports the 02:00 job removes.
CREATE INDEX "audit_exports_status_createdAt_idx" ON "audit_exports"("status", "createdAt");

ALTER TABLE "audit_exports" ADD CONSTRAINT "audit_exports_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "audit_exports" ADD CONSTRAINT "audit_exports_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
