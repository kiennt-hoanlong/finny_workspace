-- FIN-03 UC 4.4, UC 4.7, QT-13.3 f. Only adds: the backend before this one never writes the new
-- source, never reads the new column, and never touches the new table.

-- UC 4.4: a partner created from the partner picker of a voucher.
ALTER TYPE "PartnerSource" ADD VALUE 'QUICK_CREATE';

-- QT-13.3 f: the ID numbers of partners merged into this one that differ from its own.
ALTER TABLE "partners" ADD COLUMN     "otherIdentityNos" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- UC 4.7: what one company sets for a partner; a field left empty takes the default.
CREATE TABLE "partner_company_settings" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "receivableAccountCode" TEXT,
    "payableAccountCode" TEXT,
    "creditLimit" DECIMAL(18,2),
    "receivableCreditDays" INTEGER,
    "payableCreditDays" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "partner_company_settings_pkey" PRIMARY KEY ("id"),
    -- Bảng 4.7: a limit and credit days are 0 or more (UC 4.7 3c).
    CONSTRAINT "partner_company_settings_credit_limit_check" CHECK ("creditLimit" >= 0),
    CONSTRAINT "partner_company_settings_receivable_days_check" CHECK ("receivableCreditDays" >= 0),
    CONSTRAINT "partner_company_settings_payable_days_check" CHECK ("payableCreditDays" >= 0)
);

-- CreateIndex
CREATE INDEX "partner_company_settings_companyId_idx" ON "partner_company_settings"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "partner_company_settings_partnerId_companyId_key" ON "partner_company_settings"("partnerId", "companyId");

-- AddForeignKey
ALTER TABLE "partner_company_settings" ADD CONSTRAINT "partner_company_settings_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_company_settings" ADD CONSTRAINT "partner_company_settings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
