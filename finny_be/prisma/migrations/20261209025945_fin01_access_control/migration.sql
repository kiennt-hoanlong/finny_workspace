-- FIN-01 access control: companies, per-company roles and the permission matrix, employees and
-- departments, payroll account requests, login and session history, a notification outbox.
-- Additive only: the previous backend keeps running on this schema (new columns are nullable or
-- have a default). The end of this file holds what schema.prisma cannot describe.
-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'LOCKED');

-- CreateEnum
CREATE TYPE "SessionEndReason" AS ENUM ('LOGOUT', 'ENDED_BY_SELF', 'ENDED_BY_ADMIN', 'PASSWORD_CHANGED', 'PASSWORD_RESET', 'ACCOUNT_LOCKED', 'EMAIL_CHANGED', 'ROLE_CHANGED', 'COMPANY_DEACTIVATED', 'REFRESH_REUSED');

-- CreateEnum
CREATE TYPE "LoginResult" AS ENUM ('SUCCESS', 'FAILED');

-- CreateEnum
CREATE TYPE "LoginFailureReason" AS ENUM ('WRONG_PASSWORD', 'UNKNOWN_EMAIL', 'INVALID_EMAIL', 'TEMP_LOCKED', 'ACCOUNT_LOCKED', 'TEMP_PASSWORD_EXPIRED');

-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "CompanyRole" AS ENUM ('REQUESTER', 'ACCOUNTANT', 'CHIEF_ACCOUNTANT', 'MANAGER', 'CEO', 'COMPANY_ADMIN', 'REPORT_VIEWER', 'CASHIER', 'HR');

-- CreateEnum
CREATE TYPE "DepartmentStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "EmployeeStatus" AS ENUM ('ACTIVE', 'RESIGNED');

-- CreateEnum
CREATE TYPE "PayrollAccountRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "OutboxStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "activeCompanyId" TEXT,
ADD COLUMN     "endReason" "SessionEndReason",
ADD COLUMN     "endedAt" TIMESTAMP(3),
ADD COLUMN     "endedById" TEXT,
ADD COLUMN     "ip" INET,
ADD COLUMN     "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "userAgent" TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "defaultCompanyId" TEXT,
ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "lockedAt" TIMESTAMP(3),
ADD COLUMN     "lockedById" TEXT,
ADD COLUMN     "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "tempPasswordUntil" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "login_attempts" (
    "id" TEXT NOT NULL,
    "attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "emailInput" TEXT,
    "userId" TEXT,
    "result" "LoginResult" NOT NULL,
    "failureReason" "LoginFailureReason",
    "ip" INET NOT NULL,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_email_history" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "usedUntil" TIMESTAMP(3) NOT NULL,
    "changedById" TEXT NOT NULL,

    CONSTRAINT "user_email_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT,
    "taxCode" TEXT,
    "address" TEXT,
    "parentCompanyId" TEXT,
    "ownershipRatio" DECIMAL(5,4),
    "currency" CHAR(3) NOT NULL DEFAULT 'VND',
    "accountingRegime" TEXT NOT NULL DEFAULT 'TT99',
    "chiefAccountantId" TEXT,
    "legalRepId" TEXT,
    "allowDualRoles" BOOLEAN NOT NULL DEFAULT false,
    "status" "CompanyStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "code" "CompanyRole" NOT NULL,
    "displayName" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "permissions" (
    "code" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role" "CompanyRole" NOT NULL,
    "permissionCode" TEXT NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role","permissionCode")
);

-- CreateTable
CREATE TABLE "user_company_roles" (
    "userId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "role" "CompanyRole" NOT NULL,
    "assignedById" TEXT,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_company_roles_pkey" PRIMARY KEY ("userId","companyId","role")
);

-- CreateTable
CREATE TABLE "company_dual_role_evidences" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "fileKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_dual_role_evidences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "banks" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "banks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "headUserId" TEXT,
    "status" "DepartmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employees" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "userId" TEXT,
    "departmentId" TEXT NOT NULL,
    "jobTitle" TEXT,
    "managerId" TEXT,
    "citizenId" TEXT,
    "personalTaxCode" TEXT,
    "socialInsuranceNo" TEXT,
    "bankId" TEXT,
    "bankAccountNo" TEXT,
    "bankAccountHolder" TEXT,
    "hireDate" DATE,
    "resignationDate" DATE,
    "status" "EmployeeStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_account_requests" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "oldBankId" TEXT,
    "oldAccountNo" TEXT,
    "oldHolder" TEXT,
    "newBankId" TEXT NOT NULL,
    "newAccountNo" TEXT NOT NULL,
    "newHolder" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "approverRole" "CompanyRole" NOT NULL,
    "approverCompanyId" TEXT NOT NULL,
    "status" "PayrollAccountRequestStatus" NOT NULL DEFAULT 'PENDING',
    "submittedById" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "rejectReason" TEXT,

    CONSTRAINT "payroll_account_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_outbox" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "recipientUserIds" TEXT[],
    "status" "OutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "notification_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "login_attempts_attemptedAt_idx" ON "login_attempts"("attemptedAt");

-- CreateIndex
CREATE INDEX "login_attempts_userId_attemptedAt_idx" ON "login_attempts"("userId", "attemptedAt");

-- CreateIndex
CREATE INDEX "user_email_history_userId_usedUntil_idx" ON "user_email_history"("userId", "usedUntil");

-- CreateIndex
CREATE UNIQUE INDEX "companies_code_key" ON "companies"("code");

-- CreateIndex
CREATE UNIQUE INDEX "companies_taxCode_key" ON "companies"("taxCode");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_module_action_key" ON "permissions"("module", "action");

-- CreateIndex
CREATE INDEX "role_permissions_permissionCode_idx" ON "role_permissions"("permissionCode");

-- CreateIndex
CREATE INDEX "user_company_roles_companyId_role_idx" ON "user_company_roles"("companyId", "role");

-- CreateIndex
CREATE INDEX "company_dual_role_evidences_companyId_uploadedAt_idx" ON "company_dual_role_evidences"("companyId", "uploadedAt");

-- CreateIndex
CREATE UNIQUE INDEX "banks_code_key" ON "banks"("code");

-- CreateIndex
CREATE INDEX "departments_companyId_parentId_idx" ON "departments"("companyId", "parentId");

-- CreateIndex
CREATE INDEX "departments_companyId_headUserId_idx" ON "departments"("companyId", "headUserId");

-- CreateIndex
CREATE UNIQUE INDEX "departments_companyId_code_key" ON "departments"("companyId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "departments_companyId_id_key" ON "departments"("companyId", "id");

-- CreateIndex
CREATE INDEX "employees_companyId_departmentId_idx" ON "employees"("companyId", "departmentId");

-- CreateIndex
CREATE INDEX "employees_companyId_managerId_idx" ON "employees"("companyId", "managerId");

-- CreateIndex
CREATE INDEX "employees_userId_idx" ON "employees"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "employees_companyId_code_key" ON "employees"("companyId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "employees_companyId_userId_key" ON "employees"("companyId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "employees_companyId_id_key" ON "employees"("companyId", "id");

-- CreateIndex
CREATE INDEX "payroll_account_requests_employeeId_idx" ON "payroll_account_requests"("employeeId");

-- CreateIndex
CREATE INDEX "payroll_account_requests_approverCompanyId_status_idx" ON "payroll_account_requests"("approverCompanyId", "status");

-- CreateIndex
CREATE INDEX "notification_outbox_status_createdAt_idx" ON "notification_outbox"("status", "createdAt");

-- CreateIndex
CREATE INDEX "sessions_activeCompanyId_idx" ON "sessions"("activeCompanyId");

-- CreateIndex
CREATE INDEX "sessions_createdAt_idx" ON "sessions"("createdAt");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_lockedById_fkey" FOREIGN KEY ("lockedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_defaultCompanyId_fkey" FOREIGN KEY ("defaultCompanyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_activeCompanyId_fkey" FOREIGN KEY ("activeCompanyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_endedById_fkey" FOREIGN KEY ("endedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "login_attempts" ADD CONSTRAINT "login_attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_email_history" ADD CONSTRAINT "user_email_history_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_email_history" ADD CONSTRAINT "user_email_history_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_parentCompanyId_fkey" FOREIGN KEY ("parentCompanyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_chiefAccountantId_fkey" FOREIGN KEY ("chiefAccountantId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_legalRepId_fkey" FOREIGN KEY ("legalRepId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_fkey" FOREIGN KEY ("role") REFERENCES "roles"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionCode_fkey" FOREIGN KEY ("permissionCode") REFERENCES "permissions"("code") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_company_roles" ADD CONSTRAINT "user_company_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_company_roles" ADD CONSTRAINT "user_company_roles_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_company_roles" ADD CONSTRAINT "user_company_roles_role_fkey" FOREIGN KEY ("role") REFERENCES "roles"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_company_roles" ADD CONSTRAINT "user_company_roles_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_dual_role_evidences" ADD CONSTRAINT "company_dual_role_evidences_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_dual_role_evidences" ADD CONSTRAINT "company_dual_role_evidences_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_companyId_parentId_fkey" FOREIGN KEY ("companyId", "parentId") REFERENCES "departments"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_companyId_headUserId_fkey" FOREIGN KEY ("companyId", "headUserId") REFERENCES "employees"("companyId", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_companyId_departmentId_fkey" FOREIGN KEY ("companyId", "departmentId") REFERENCES "departments"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_companyId_managerId_fkey" FOREIGN KEY ("companyId", "managerId") REFERENCES "employees"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "banks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_account_requests" ADD CONSTRAINT "payroll_account_requests_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_account_requests" ADD CONSTRAINT "payroll_account_requests_oldBankId_fkey" FOREIGN KEY ("oldBankId") REFERENCES "banks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_account_requests" ADD CONSTRAINT "payroll_account_requests_newBankId_fkey" FOREIGN KEY ("newBankId") REFERENCES "banks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_account_requests" ADD CONSTRAINT "payroll_account_requests_approverCompanyId_fkey" FOREIGN KEY ("approverCompanyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_account_requests" ADD CONSTRAINT "payroll_account_requests_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_account_requests" ADD CONSTRAINT "payroll_account_requests_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The nine fixed roles. Code refers to them by `code`; an administrator may rename them.
INSERT INTO "roles" ("code", "displayName", "sortOrder", "updatedAt") VALUES
    ('REQUESTER', 'Người lập phiếu', 1, CURRENT_TIMESTAMP),
    ('ACCOUNTANT', 'Kế toán', 2, CURRENT_TIMESTAMP),
    ('CHIEF_ACCOUNTANT', 'Kế toán trưởng', 3, CURRENT_TIMESTAMP),
    ('MANAGER', 'Quản lý', 4, CURRENT_TIMESTAMP),
    ('CEO', 'Tổng giám đốc', 5, CURRENT_TIMESTAMP),
    ('COMPANY_ADMIN', 'Quản trị', 6, CURRENT_TIMESTAMP),
    ('REPORT_VIEWER', 'Xem báo cáo', 7, CURRENT_TIMESTAMP),
    ('CASHIER', 'Thủ quỹ', 8, CURRENT_TIMESTAMP),
    ('HR', 'Nhân sự', 9, CURRENT_TIMESTAMP);

-- Not expressible in schema.prisma.

-- Role display names are unique ignoring case.
CREATE UNIQUE INDEX "roles_displayName_lower_key" ON "roles" (lower("displayName"));

-- Only one company has no parent: the root.
CREATE UNIQUE INDEX "companies_single_root_key" ON "companies" ((true)) WHERE "parentCompanyId" IS NULL;

-- At most one pending payroll account request per employee.
CREATE UNIQUE INDEX "payroll_account_requests_one_pending_key" ON "payroll_account_requests" ("employeeId") WHERE "status" = 'PENDING';

ALTER TABLE "login_attempts" ADD CONSTRAINT "login_attempts_failure_reason_check"
    CHECK (("result" = 'FAILED') = ("failureReason" IS NOT NULL));

ALTER TABLE "companies" ADD CONSTRAINT "companies_ownership_ratio_check"
    CHECK ("ownershipRatio" BETWEEN 0 AND 1);

ALTER TABLE "companies" ADD CONSTRAINT "companies_not_own_parent_check"
    CHECK ("parentCompanyId" <> "id");

ALTER TABLE "departments" ADD CONSTRAINT "departments_not_own_parent_check"
    CHECK ("parentId" <> "id");

ALTER TABLE "employees" ADD CONSTRAINT "employees_not_own_manager_check"
    CHECK ("managerId" <> "id");

ALTER TABLE "employees" ADD CONSTRAINT "employees_resignation_after_hire_check"
    CHECK ("resignationDate" >= "hireDate");

ALTER TABLE "company_dual_role_evidences" ADD CONSTRAINT "company_dual_role_evidences_size_check"
    CHECK ("sizeBytes" > 0);
