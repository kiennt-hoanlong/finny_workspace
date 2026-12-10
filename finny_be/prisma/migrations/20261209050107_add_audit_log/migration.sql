-- The audit log (FIN-21 UC 4.1, FIN-01 QT-34): one line per record a change touches, written in
-- the transaction of that change. Additive only. The end of this file holds what schema.prisma
-- cannot describe: the single counter row and the triggers that keep the log append only.
-- CreateEnum
CREATE TYPE "AuditSource" AS ENUM ('USER', 'SETUP', 'SCHEDULE', 'ADMIN_COMMAND', 'BACKUP_RESTORE');

-- CreateTable
CREATE TABLE "audit_logs" (
    "seq" INTEGER NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "companyId" TEXT,
    "relatedCompanyIds" TEXT[],
    "actorId" TEXT,
    "runBy" TEXT,
    "action" VARCHAR(50) NOT NULL,
    "module" VARCHAR(20),
    "objectType" VARCHAR(63) NOT NULL,
    "objectId" TEXT,
    "before" JSONB,
    "after" JSONB,
    "ip" TEXT,
    "userAgent" TEXT,
    "traceId" VARCHAR(64),
    "source" "AuditSource" NOT NULL,
    "hash" CHAR(64) NOT NULL,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("seq")
);

-- CreateTable
CREATE TABLE "audit_log_head" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "lastSeq" INTEGER NOT NULL DEFAULT 0,
    "lastHash" VARCHAR(64) NOT NULL DEFAULT '',

    CONSTRAINT "audit_log_head_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_logs_objectType_objectId_seq_idx" ON "audit_logs"("objectType", "objectId", "seq");

-- CreateIndex
CREATE INDEX "audit_logs_companyId_occurredAt_idx" ON "audit_logs"("companyId", "occurredAt");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_occurredAt_idx" ON "audit_logs"("actorId", "occurredAt");

-- CreateIndex
CREATE INDEX "audit_logs_traceId_idx" ON "audit_logs"("traceId");

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

-- The counter is one row, created here and never inserted again.
INSERT INTO "audit_log_head" ("id", "lastSeq", "lastHash") VALUES (1, 0, '');

ALTER TABLE "audit_log_head" ADD CONSTRAINT "audit_log_head_single_row_check" CHECK ("id" = 1);

-- Nobody changes or removes a line of the audit log (FIN-21 QT-06), whatever the application does.
-- Removing lines past their retention period will get its own, explicit way in when it is built.
CREATE FUNCTION "audit_logs_refuse_change"() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is append only: % is not allowed', TG_OP
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_logs_append_only"
    BEFORE UPDATE OR DELETE ON "audit_logs"
    FOR EACH ROW EXECUTE FUNCTION "audit_logs_refuse_change"();

-- TRUNCATE fires no row trigger, and one on "users" would cascade here.
CREATE TRIGGER "audit_logs_no_truncate"
    BEFORE TRUNCATE ON "audit_logs"
    FOR EACH STATEMENT EXECUTE FUNCTION "audit_logs_refuse_change"();
