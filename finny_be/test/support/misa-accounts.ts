import { execFileSync } from 'node:child_process';
import path from 'node:path';
import {
  EAccountType,
  EAuditAction,
  EAuditObjectType,
  IMisaAccount,
  IMisaAccountExport,
} from '@finny/shared';
import { z } from 'zod';
import { ITestApp } from './app';
import { assertTestDatabase } from './database';

const ROOT = path.join(__dirname, '../..');

export const CHART_SEED = '20261217090000_fin02_seed_accounts';
export const MISA_LOOKUP_SEED = '20261223090100_fin02_seed_misa_accounts';

/** Runs the SQL of a migration again, as Postgres runs it on deploy: `resetDatabase` took its rows. */
export const runMigration = (folder: string): void => {
  assertTestDatabase(process.env.DATABASE_URL);
  execFileSync(
    path.join(ROOT, 'node_modules/.bin/prisma'),
    [
      'db',
      'execute',
      '--file',
      path.join(ROOT, 'prisma/migrations', folder, 'migration.sql'),
      '--url',
      process.env.DATABASE_URL ?? '',
    ],
    { cwd: ROOT, stdio: 'pipe', timeout: 60_000 },
  );
};

/** The 195 accounts of the chart and the 118 rows of the lookup, as a new Finny has them. */
export const seedMisaLookup = (): void => {
  runMigration(CHART_SEED);
  runMigration(MISA_LOOKUP_SEED);
};

export const misaAccountSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  finnyAccount: z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() }).nullable(),
  editedBy: z.strictObject({ id: z.uuid(), name: z.string() }).nullable(),
  editedAt: z.iso.datetime().nullable(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IMisaAccount>;

export const misaAccountExportSchema = z.strictObject({
  companyName: z.string(),
  exportedAt: z.iso.datetime(),
  exportedBy: z.string(),
  rows: z.array(misaAccountSchema).min(1),
}) satisfies z.ZodType<IMisaAccountExport>;

/** The id of a shared account of the chart. */
export const findSharedAccountId = async (app: ITestApp, code: string): Promise<string> =>
  (
    await app.prisma.account.findFirstOrThrow({
      where: { code, companyId: null },
      select: { id: true },
    })
  ).id;

/** An own account of a company under a shared one. */
export const createOwnAccount = async (
  app: ITestApp,
  companyId: string,
  code: string,
  parentCode: string,
): Promise<string> =>
  (
    await app.prisma.account.create({
      data: {
        companyId,
        code,
        name: `Tài khoản riêng ${code}`,
        parentId: await findSharedAccountId(app, parentCode),
        level: 3,
        type: EAccountType.Expense,
      },
      select: { id: true },
    })
  ).id;

/** A shared account, under a shared one or at the top of the chart. */
export const createSharedAccount = async (
  app: ITestApp,
  code: string,
  parentCode: string | null,
): Promise<string> =>
  (
    await app.prisma.account.create({
      data: {
        code,
        name: `Tài khoản ${code}`,
        parentId: parentCode && (await findSharedAccountId(app, parentCode)),
        level: parentCode ? 3 : 1,
        type: EAccountType.Revenue,
      },
      select: { id: true },
    })
  ).id;

/** A row of the lookup as the database has it. */
export const readLookupRow = (app: ITestApp, code: string) =>
  app.prisma.misaAccount.findUniqueOrThrow({
    where: { code },
    select: {
      id: true,
      name: true,
      finnyAccount: { select: { code: true } },
      editedById: true,
      editedAt: true,
      updatedAt: true,
    },
  });

/** The lines "Sửa" of the lookup in the audit log, oldest first. */
export const findLookupEdits = (app: ITestApp) =>
  app.prisma.auditLog.findMany({
    where: { objectType: EAuditObjectType.MisaAccount, action: EAuditAction.Update },
    orderBy: { seq: 'asc' },
  });
