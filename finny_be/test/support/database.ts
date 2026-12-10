import { PrismaClient } from '@prisma/client';

/**
 * Refuses any database whose name does not end in `_test`. The suite empties tables, so this is
 * what stands between a wrong DATABASE_URL and a development or production database.
 */
export const assertTestDatabase = (url: string | undefined): void => {
  let name = '';
  try {
    name = decodeURIComponent(new URL(url ?? '').pathname.replace(/^\//, ''));
  } catch {
    // Not a URL: `name` stays empty and the check below refuses it.
  }
  if (!name.endsWith('_test')) {
    throw new Error(
      `The e2e suite only runs against a database whose name ends in "_test" (got "${name}").`,
    );
  }
};

/** The nine fixed roles, as the migration inserts them: emptying `users` takes them along. */
const ROLES = [
  ['REQUESTER', 'Người lập phiếu'],
  ['ACCOUNTANT', 'Kế toán'],
  ['CHIEF_ACCOUNTANT', 'Kế toán trưởng'],
  ['MANAGER', 'Quản lý'],
  ['CEO', 'Tổng giám đốc'],
  ['COMPANY_ADMIN', 'Quản trị'],
  ['REPORT_VIEWER', 'Xem báo cáo'],
  ['CASHIER', 'Thủ quỹ'],
  ['HR', 'Nhân sự'],
] as const;

/**
 * Empties every table the application writes to. CASCADE takes along every table that points to
 * one of these: sessions, companies, roles and the audit log with their users, partners with the
 * users who wrote them. The audit log then starts again from line 1 and the fixed roles are put
 * back.
 */
export const resetDatabase = async (prisma: PrismaClient): Promise<void> => {
  assertTestDatabase(process.env.DATABASE_URL);
  await prisma.$transaction([
    // The audit log refuses to be emptied; only a test database is ever asked to.
    prisma.$executeRaw`ALTER TABLE "audit_logs" DISABLE TRIGGER "audit_logs_no_truncate"`,
    prisma.$executeRaw`TRUNCATE TABLE "users", "products", "partner_groups", "audit_logs", "login_failure_counters", "notification_outbox", "scheduled_jobs" RESTART IDENTITY CASCADE`,
    prisma.$executeRaw`ALTER TABLE "audit_logs" ENABLE TRIGGER "audit_logs_no_truncate"`,
    prisma.$executeRaw`UPDATE "audit_log_head" SET "lastSeq" = 0, "lastHash" = ''`,
    prisma.companyRoleDefinition.createMany({
      data: ROLES.map(([code, displayName], index) => ({
        code,
        displayName,
        sortOrder: index + 1,
      })),
    }),
  ]);
};
