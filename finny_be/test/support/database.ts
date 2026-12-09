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
 * Empties every table the application writes to. CASCADE takes along every table that points to
 * one of these: sessions, companies and the audit log with their users, partners with the users
 * who wrote them. The audit log then starts again from line 1.
 */
export const resetDatabase = async (prisma: PrismaClient): Promise<void> => {
  assertTestDatabase(process.env.DATABASE_URL);
  await prisma.$transaction([
    // The audit log refuses to be emptied; only a test database is ever asked to.
    prisma.$executeRaw`ALTER TABLE "audit_logs" DISABLE TRIGGER "audit_logs_no_truncate"`,
    prisma.$executeRaw`TRUNCATE TABLE "users", "products", "partner_groups", "audit_logs" RESTART IDENTITY CASCADE`,
    prisma.$executeRaw`ALTER TABLE "audit_logs" ENABLE TRIGGER "audit_logs_no_truncate"`,
    prisma.$executeRaw`UPDATE "audit_log_head" SET "lastSeq" = 0, "lastHash" = ''`,
  ]);
};
