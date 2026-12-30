import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { assertTestDatabase } from './support/database';

const ROOT = path.join(__dirname, '..');
const PRISMA_DIR = path.join(ROOT, 'prisma');
const MIGRATION = '20261230120400_fin03_merge_moved_entries';
/** A database of its own: the one of the suite is already past the migration. */
const DATABASE = 'finny_merge_moved_test';
const HASH = 'a'.repeat(64);

const composeUrl = (): string => {
  const url = new URL(process.env.DATABASE_URL ?? '');
  url.pathname = `/${DATABASE}`;
  return url.toString();
};

const deploy = (prismaDir: string): void => {
  execFileSync(
    path.join(ROOT, 'node_modules/.bin/prisma'),
    ['migrate', 'deploy', '--schema', path.join(prismaDir, 'schema.prisma')],
    { cwd: ROOT, env: { ...process.env, DATABASE_URL: composeUrl() }, stdio: 'pipe' },
  );
};

/** The statement of docs/operations.md mục 5, as an operator runs it after a rollback. */
const readRefillStatement = (): string => {
  const document = readFileSync(path.join(ROOT, '../docs/operations.md'), 'utf8');
  const statement = [...document.matchAll(/```sql\n([\s\S]*?)```/g)]
    .map(([, sql]) => sql ?? '')
    .find((sql) => sql.includes('"movedEntryIds"'));
  if (!statement) {
    throw new Error('docs/operations.md has no statement about "movedEntryIds"');
  }
  return statement;
};

describe('US-04 R16: the migration that says which vouchers each merge moved', () => {
  const admin = new PrismaClient();
  const prisma = new PrismaClient({ datasourceUrl: composeUrl() });
  const earlierDir = mkdtempSync(path.join(tmpdir(), 'finny-prisma-'));

  /** As the previous backend writes a pair waiting: it does not know the column. */
  const insertSuggestion = (id: string, first: string, second: string) =>
    prisma.$executeRaw`
      INSERT INTO "partner_merge_suggestions"
        ("id", "firstPartnerId", "secondPartnerId", "signals", "origin", "status", "createdById")
      VALUES (${id}, ${first}, ${second}, '{}', 'USER_SUGGESTED', 'PENDING', 'u-ktt')`;
  let seq = 0;
  const insertLine = (
    traceId: string,
    [objectType, action, objectId]: [string, string, string],
    before: Record<string, string>,
    after: Record<string, string>,
  ) => {
    seq += 1;
    return prisma.$executeRaw`
      INSERT INTO "audit_logs" ("seq", "occurredAt", "relatedCompanyIds", "action", "objectType",
                                "objectId", "before", "after", "traceId", "source", "hash")
      VALUES (${seq}, now(), '{}', ${action}, ${objectType}, ${objectId},
              ${JSON.stringify(before)}::jsonb, ${JSON.stringify(after)}::jsonb, ${traceId},
              'USER', ${HASH})`;
  };
  const insertMerge = (traceId: string, id: string, merged: string, kept: string) =>
    insertLine(
      traceId,
      ['PARTNER_MERGE_SUGGESTION', 'APPROVE', id],
      { status: 'PENDING' },
      { status: 'MERGED', mergedPartnerId: merged, keptPartnerId: kept },
    );
  const insertMove = (traceId: string, entryId: string, from: string, to: string) =>
    insertLine(
      traceId,
      ['JOURNAL_ENTRY', 'UPDATE', entryId],
      { partnerId: from },
      { partnerId: to },
    );
  const readMoved = () =>
    prisma.$queryRaw<{ id: string; movedEntryIds: string[] }[]>`
      SELECT "id", "movedEntryIds" FROM "partner_merge_suggestions" ORDER BY "id"`;

  beforeAll(async () => {
    assertTestDatabase(process.env.DATABASE_URL);
    assertTestDatabase(composeUrl());
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DATABASE}"`);
    await admin.$executeRawUnsafe(`CREATE DATABASE "${DATABASE}"`);
    cpSync(PRISMA_DIR, earlierDir, { recursive: true });
    for (const name of readdirSync(path.join(earlierDir, 'migrations'))) {
      if (name >= MIGRATION && name !== 'migration_lock.toml') {
        rmSync(path.join(earlierDir, 'migrations', name), { recursive: true });
      }
    }
    deploy(earlierDir);
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DATABASE}"`);
    await admin.$disconnect();
    rmSync(earlierDir, { recursive: true });
  });

  it('gives a merge the drafts its request moved, others none, and still takes a row of the backend before', async () => {
    await prisma.$executeRaw`
      INSERT INTO "users" ("id", "email", "name", "passwordHash", "updatedAt")
      VALUES ('u-ktt', 'ketoantruong@hoanlong.vn', 'Kế toán trưởng', 'x', now())`;
    await prisma.$executeRaw`
      INSERT INTO "partners"
        ("id", "code", "name", "isCustomer", "createdById", "updatedById", "updatedAt")
      VALUES ('p-1', 'DT00125', 'A', true, 'u-ktt', 'u-ktt', now()),
             ('p-2', 'DT00131', 'B', true, 'u-ktt', 'u-ktt', now()),
             ('p-3', 'DT00136', 'C', true, 'u-ktt', 'u-ktt', now()),
             ('p-4', 'DT00150', 'D', true, 'u-ktt', 'u-ktt', now())`;
    // Two drafts moved, in the order the log has them.
    await insertSuggestion('a-two', 'p-2', 'p-1');
    await insertMove('t-1', 'je-9', 'p-2', 'p-1');
    await insertMove('t-1', 'je-1', 'p-2', 'p-1');
    await insertMerge('t-1', 'a-two', 'p-2', 'p-1');
    // None moved; an entry of the same two partners changed by hand, in a request of its own.
    await insertSuggestion('b-none', 'p-3', 'p-1');
    await insertMerge('t-2', 'b-none', 'p-3', 'p-1');
    await insertMove('t-3', 'je-5', 'p-3', 'p-1');
    // A line of that request that is about something else.
    await insertMove('t-2', 'je-6', 'p-4', 'p-3');
    await insertSuggestion('c-waiting', 'p-4', 'p-1');

    cpSync(
      path.join(PRISMA_DIR, 'migrations', MIGRATION),
      path.join(earlierDir, 'migrations', MIGRATION),
      { recursive: true },
    );
    deploy(earlierDir);
    await insertSuggestion('d-old-backend', 'p-4', 'p-3');

    expect(await readMoved()).toEqual([
      { id: 'a-two', movedEntryIds: ['je-9', 'je-1'] },
      { id: 'b-none', movedEntryIds: [] },
      { id: 'c-waiting', movedEntryIds: [] },
      { id: 'd-old-backend', movedEntryIds: [] },
    ]);

    // That backend merges the pair too: an operator fills its list once the new one is back.
    await insertMove('t-4', 'je-7', 'p-4', 'p-3');
    await insertMerge('t-4', 'd-old-backend', 'p-4', 'p-3');
    const statement = readRefillStatement();
    const first = await prisma.$executeRawUnsafe(statement);
    const again = await prisma.$executeRawUnsafe(statement);

    expect([first, again]).toEqual([1, 0]);
    expect(await readMoved()).toEqual([
      { id: 'a-two', movedEntryIds: ['je-9', 'je-1'] },
      { id: 'b-none', movedEntryIds: [] },
      { id: 'c-waiting', movedEntryIds: [] },
      { id: 'd-old-backend', movedEntryIds: ['je-7'] },
    ]);
  }, 120_000);
});
