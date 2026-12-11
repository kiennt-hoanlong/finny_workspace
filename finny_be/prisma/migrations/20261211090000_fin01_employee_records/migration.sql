-- CreateEnum
CREATE TYPE "PayrollAccountRequestKind" AS ENUM ('ADD', 'CHANGE', 'REMOVE');

-- AlterTable
ALTER TABLE "employees" ADD COLUMN     "bankAccountNoHash" TEXT,
ADD COLUMN     "citizenIdHash" TEXT,
ADD COLUMN     "formerUserId" TEXT,
ADD COLUMN     "formerUserUnlinkedAt" TIMESTAMP(3),
ADD COLUMN     "payrollAccountChangedAt" TIMESTAMP(3),
ADD COLUMN     "personalDataErasedAt" TIMESTAMP(3),
ADD COLUMN     "personalTaxCodeHash" TEXT,
ADD COLUMN     "rehireDate" DATE,
ADD COLUMN     "resignationProcessedAt" TIMESTAMP(3),
ADD COLUMN     "socialInsuranceNoHash" TEXT;

-- AlterTable
ALTER TABLE "payroll_account_requests" ADD COLUMN     "documentId" TEXT,
ADD COLUMN     "kind" "PayrollAccountRequestKind" NOT NULL DEFAULT 'CHANGE',
ADD COLUMN     "newAccountNoHash" TEXT,
ADD COLUMN     "withdrawnAt" TIMESTAMP(3),
ALTER COLUMN "newBankId" DROP NOT NULL,
ALTER COLUMN "newAccountNo" DROP NOT NULL,
ALTER COLUMN "newHolder" DROP NOT NULL,
ALTER COLUMN "reason" DROP NOT NULL;

-- CreateTable
CREATE TABLE "stored_files" (
    "id" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stored_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monthly_report_runs" (
    "companyId" TEXT NOT NULL,
    "month" DATE NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monthly_report_runs_pkey" PRIMARY KEY ("companyId","month")
);

-- CreateTable
CREATE TABLE "job_leases" (
    "name" TEXT NOT NULL,
    "lockedUntil" TIMESTAMP(3) NOT NULL,
    "lockedBy" TEXT,

    CONSTRAINT "job_leases_pkey" PRIMARY KEY ("name")
);

-- CreateIndex
CREATE UNIQUE INDEX "stored_files_storageKey_key" ON "stored_files"("storageKey");

-- CreateIndex
CREATE INDEX "stored_files_uploadedAt_idx" ON "stored_files"("uploadedAt");

-- CreateIndex
CREATE INDEX "employees_citizenIdHash_idx" ON "employees"("citizenIdHash");

-- CreateIndex
CREATE INDEX "employees_bankAccountNoHash_idx" ON "employees"("bankAccountNoHash");

-- CreateIndex
CREATE INDEX "employees_status_resignationDate_idx" ON "employees"("status", "resignationDate");

-- CreateIndex
CREATE UNIQUE INDEX "employees_companyId_citizenIdHash_key" ON "employees"("companyId", "citizenIdHash");

-- CreateIndex
CREATE UNIQUE INDEX "employees_companyId_personalTaxCodeHash_key" ON "employees"("companyId", "personalTaxCodeHash");

-- CreateIndex
CREATE UNIQUE INDEX "employees_companyId_socialInsuranceNoHash_key" ON "employees"("companyId", "socialInsuranceNoHash");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_account_requests_documentId_key" ON "payroll_account_requests"("documentId");

-- CreateIndex
CREATE INDEX "payroll_account_requests_newAccountNoHash_idx" ON "payroll_account_requests"("newAccountNoHash");

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_formerUserId_fkey" FOREIGN KEY ("formerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_account_requests" ADD CONSTRAINT "payroll_account_requests_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monthly_report_runs" ADD CONSTRAINT "monthly_report_runs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- QT-44.2 h: only a removal has no new account.
ALTER TABLE "payroll_account_requests" ADD CONSTRAINT "payroll_account_requests_new_account_check"
    CHECK ("kind" = 'REMOVE' OR ("newBankId" IS NOT NULL AND "newAccountNo" IS NOT NULL AND "newHolder" IS NOT NULL));

-- QT-49b: lines past their retention period leave the audit log, oldest first, by the 02:00 job
-- only. That job sets `finny.audit_retention_purge` for its own transaction (SET LOCAL); every
-- other UPDATE, DELETE or TRUNCATE is still refused.
CREATE OR REPLACE FUNCTION "audit_logs_refuse_change"() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' AND current_setting('finny.audit_retention_purge', true) = 'on' THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION 'audit_logs is append only: % is not allowed', TG_OP
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;

-- Story question 7: "nv012" and "NV012" are one code in a company. The unique index on the code as
-- typed stays for the composite foreign keys; this one decides between two saves.
CREATE UNIQUE INDEX "employees_companyId_code_ci_key" ON "employees" ("companyId", lower("code"));
