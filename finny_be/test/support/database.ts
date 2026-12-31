import { ECompanyRole, ROLE_ORIGINAL_NAMES, ROLE_SEEDED_DESCRIPTIONS } from '@finny/shared';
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

/**
 * The nine fixed roles, as the migrations leave them (names, then the descriptions of
 * `fin01_role_descriptions`): emptying `users` takes them along.
 */
const ROLES = Object.values(ECompanyRole);

/**
 * Empties every table the application writes to. CASCADE takes along every table that points to
 * one of these: sessions, companies, roles and the audit log with their users, partners with the
 * users who wrote them, the journal and what is kept from it with their companies. The audit log
 * then starts again from line 1 and the fixed roles are put back.
 */
export const resetDatabase = async (prisma: PrismaClient): Promise<void> => {
  assertTestDatabase(process.env.DATABASE_URL);
  await prisma.$transaction([
    // The audit log, the journal entries, their revisions and the exports to MISA refuse to be
    // emptied; only a test database is ever asked to.
    prisma.$executeRaw`ALTER TABLE "audit_logs" DISABLE TRIGGER "audit_logs_no_truncate"`,
    prisma.$executeRaw`ALTER TABLE "journal_entries" DISABLE TRIGGER "journal_entries_no_truncate"`,
    prisma.$executeRaw`ALTER TABLE "journal_entry_revisions" DISABLE TRIGGER "journal_entry_revisions_no_truncate"`,
    prisma.$executeRaw`ALTER TABLE "misa_exports" DISABLE TRIGGER "misa_exports_no_truncate"`,
    prisma.$executeRaw`TRUNCATE TABLE "users", "accounts", "products", "partner_groups", "audit_logs", "login_failure_counters", "notification_outbox", "notice_resend_batches", "scheduled_jobs", "job_leases", "currencies" RESTART IDENTITY CASCADE`,
    // FIN-04: the one row that says whether sending through Lark is paused.
    prisma.$executeRaw`UPDATE "lark_send_state" SET "pausedSince" = NULL, "pauseReason" = NULL, "consecutiveFailures" = 0, "lastProbeAt" = NULL`,
    prisma.$executeRaw`ALTER TABLE "audit_logs" ENABLE TRIGGER "audit_logs_no_truncate"`,
    prisma.$executeRaw`ALTER TABLE "journal_entries" ENABLE TRIGGER "journal_entries_no_truncate"`,
    prisma.$executeRaw`ALTER TABLE "journal_entry_revisions" ENABLE TRIGGER "journal_entry_revisions_no_truncate"`,
    prisma.$executeRaw`ALTER TABLE "misa_exports" ENABLE TRIGGER "misa_exports_no_truncate"`,
    // FIN-02 UC 4.13: VND is seeded by a migration, the truncate above took it away.
    prisma.$executeRaw`INSERT INTO "currencies" ("code", "name", "decimals", "isBase", "status", "updatedAt") VALUES ('VND', 'Đồng Việt Nam', 0, true, 'ACTIVE', CURRENT_TIMESTAMP)`,
    // FIN-02 QT-76: Bảng 4.10c: the shared rules of the seeded types come from migrations too; the
    // truncate took them away with the companies.
    prisma.$executeRaw`INSERT INTO "voucher_attachment_rules" ("id", "voucherTypeId", "companyId", "attachmentRequired", "updatedAt") SELECT gen_random_uuid()::text, "id", NULL, true, CURRENT_TIMESTAMP FROM "voucher_types" WHERE "code" IN ('PKT', 'PT', 'PC', 'HDM', 'HDB', 'PCT')`,
    prisma.$executeRaw`UPDATE "audit_log_head" SET "lastSeq" = 0, "lastHash" = ''`,
    prisma.companyRoleDefinition.createMany({
      data: ROLES.map((code, index) => ({
        code,
        displayName: ROLE_ORIGINAL_NAMES[code],
        description: ROLE_SEEDED_DESCRIPTIONS[code],
        sortOrder: index + 1,
      })),
    }),
  ]);
};
