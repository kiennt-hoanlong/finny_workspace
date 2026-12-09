-- FIN-03 partner directory: partners (customers and suppliers, one directory for every company),
-- their groups and bank accounts, and requests to change a partner's code with the two approvals
-- each one needs. Additive only: new tables and enums, no existing table changes, so the previous
-- backend keeps running on this schema. The end of this file holds what schema.prisma cannot
-- describe.
-- CreateEnum
CREATE TYPE "PartnerKind" AS ENUM ('ORGANIZATION', 'INDIVIDUAL');

-- CreateEnum
CREATE TYPE "PartnerStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'MERGED');

-- CreateEnum
CREATE TYPE "PartnerCodeChangeStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "PartnerCodeChangeDecision" AS ENUM ('APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "partners" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "PartnerKind" NOT NULL DEFAULT 'ORGANIZATION',
    "isCustomer" BOOLEAN NOT NULL DEFAULT false,
    "isSupplier" BOOLEAN NOT NULL DEFAULT false,
    "taxCode" TEXT,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "note" TEXT,
    "status" "PartnerStatus" NOT NULL DEFAULT 'ACTIVE',
    "internalCompanyId" TEXT,
    "mergedIntoId" TEXT,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "partners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_groups" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "partner_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_group_members" (
    "partnerId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_group_members_pkey" PRIMARY KEY ("partnerId","groupId")
);

-- CreateTable
CREATE TABLE "partner_bank_accounts" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "bankId" TEXT NOT NULL,
    "accountNo" TEXT NOT NULL,
    "branch" TEXT,
    "accountHolder" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "partner_bank_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_code_changes" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "oldCode" TEXT NOT NULL,
    "newCode" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "approverCompanyId" TEXT NOT NULL,
    "status" "PartnerCodeChangeStatus" NOT NULL DEFAULT 'PENDING',
    "submittedById" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "partner_code_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_code_change_approvals" (
    "id" TEXT NOT NULL,
    "changeId" TEXT NOT NULL,
    "approverRole" "CompanyRole" NOT NULL,
    "decision" "PartnerCodeChangeDecision" NOT NULL,
    "rejectReason" TEXT,
    "decidedById" TEXT NOT NULL,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_code_change_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "partners_code_key" ON "partners"("code");

-- CreateIndex
CREATE UNIQUE INDEX "partners_internalCompanyId_key" ON "partners"("internalCompanyId");

-- CreateIndex
CREATE INDEX "partners_taxCode_idx" ON "partners"("taxCode");

-- CreateIndex
CREATE INDEX "partners_mergedIntoId_idx" ON "partners"("mergedIntoId");

-- CreateIndex
CREATE UNIQUE INDEX "partner_groups_code_key" ON "partner_groups"("code");

-- CreateIndex
CREATE INDEX "partner_group_members_groupId_idx" ON "partner_group_members"("groupId");

-- CreateIndex
CREATE INDEX "partner_bank_accounts_bankId_idx" ON "partner_bank_accounts"("bankId");

-- CreateIndex
CREATE UNIQUE INDEX "partner_bank_accounts_partnerId_bankId_accountNo_key" ON "partner_bank_accounts"("partnerId", "bankId", "accountNo");

-- CreateIndex
CREATE INDEX "partner_code_changes_partnerId_idx" ON "partner_code_changes"("partnerId");

-- CreateIndex
CREATE INDEX "partner_code_changes_approverCompanyId_status_idx" ON "partner_code_changes"("approverCompanyId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "partner_code_change_approvals_changeId_approverRole_key" ON "partner_code_change_approvals"("changeId", "approverRole");

-- AddForeignKey
ALTER TABLE "partners" ADD CONSTRAINT "partners_internalCompanyId_fkey" FOREIGN KEY ("internalCompanyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partners" ADD CONSTRAINT "partners_mergedIntoId_fkey" FOREIGN KEY ("mergedIntoId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partners" ADD CONSTRAINT "partners_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partners" ADD CONSTRAINT "partners_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_group_members" ADD CONSTRAINT "partner_group_members_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_group_members" ADD CONSTRAINT "partner_group_members_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "partner_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_bank_accounts" ADD CONSTRAINT "partner_bank_accounts_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_bank_accounts" ADD CONSTRAINT "partner_bank_accounts_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "banks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_code_changes" ADD CONSTRAINT "partner_code_changes_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_code_changes" ADD CONSTRAINT "partner_code_changes_approverCompanyId_fkey" FOREIGN KEY ("approverCompanyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_code_changes" ADD CONSTRAINT "partner_code_changes_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_code_change_approvals" ADD CONSTRAINT "partner_code_change_approvals_changeId_fkey" FOREIGN KEY ("changeId") REFERENCES "partner_code_changes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_code_change_approvals" ADD CONSTRAINT "partner_code_change_approvals_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Not expressible in schema.prisma.

-- At most one pending code change per partner.
CREATE UNIQUE INDEX "partner_code_changes_one_pending_key" ON "partner_code_changes" ("partnerId") WHERE "status" = 'PENDING';

ALTER TABLE "partner_code_changes" ADD CONSTRAINT "partner_code_changes_new_code_differs_check"
    CHECK ("newCode" <> "oldCode");

ALTER TABLE "partner_code_change_approvals" ADD CONSTRAINT "partner_code_change_approvals_role_check"
    CHECK ("approverRole" IN ('CHIEF_ACCOUNTANT', 'CEO'));

ALTER TABLE "partner_code_change_approvals" ADD CONSTRAINT "partner_code_change_approvals_reject_reason_check"
    CHECK (("decision" = 'REJECTED') = ("rejectReason" IS NOT NULL));

ALTER TABLE "partners" ADD CONSTRAINT "partners_merged_into_check"
    CHECK (("status" = 'MERGED') = ("mergedIntoId" IS NOT NULL));

ALTER TABLE "partners" ADD CONSTRAINT "partners_not_merged_into_itself_check"
    CHECK ("mergedIntoId" <> "id");
