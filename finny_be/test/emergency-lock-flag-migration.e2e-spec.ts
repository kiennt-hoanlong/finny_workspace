import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../src/database/prisma.service';
import { UserCredentialsService } from '../src/modules/users/user-credentials.service';
import { assertTestDatabase } from './support/database';

const ROOT = path.join(__dirname, '..');
const PRISMA_DIR = path.join(ROOT, 'prisma');
const MIGRATION = '20261225110000_fin01_emergency_lock_flag';
/** A database of its own: the one of the suite is already past the migration. */
const DATABASE = 'finny_emergency_lock_test';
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

describe('US-06 TASK-1360: the migration that marks emergency locks', () => {
  const admin = new PrismaClient();
  const prisma = new PrismaClient({ datasourceUrl: composeUrl() });
  const earlierDir = mkdtempSync(path.join(tmpdir(), 'finny-prisma-'));

  /** As the previous backend stores them: the moment of a lock in UTC, to the millisecond. */
  const insertUser = (id: string, status: 'ACTIVE' | 'LOCKED', lockedAt: string | null) =>
    prisma.$executeRaw`
      INSERT INTO "users" ("id", "email", "name", "passwordHash", "status", "lockedAt", "updatedAt")
      VALUES (${id}, ${`${id}@mindra.vn`}, ${id}, 'hash', ${status}::"UserStatus",
              ${lockedAt?.replace('Z', '') ?? null}::timestamp, '2026-12-20 01:02:03.004')`;
  let seq = 0;
  const insertLine = (
    action: string,
    objectId: string,
    after: Record<string, string | null>,
    objectType = 'USER',
  ) => {
    seq += 1;
    return prisma.$executeRaw`
      INSERT INTO "audit_logs" ("seq", "occurredAt", "relatedCompanyIds", "action", "objectType",
                                "objectId", "after", "source", "hash")
      VALUES (${seq}, '2026-12-20 01:02:04', '{}', ${action}, ${objectType}, ${objectId},
              ${JSON.stringify(after)}::jsonb, 'USER', ${HASH})`;
  };
  const readUsers = () =>
    prisma.$queryRaw<{ id: string; row: Record<string, unknown> }[]>`
      SELECT "id", to_jsonb(u) AS "row" FROM "users" u ORDER BY "id"`;
  const readLines = () =>
    prisma.$queryRaw<unknown[]>`SELECT to_jsonb(a) AS "row" FROM "audit_logs" a ORDER BY "seq"`;
  const isMarked = async (id: string): Promise<unknown> =>
    (await readUsers()).find((user) => user.id === id)?.row.isEmergencyLocked;

  beforeAll(async () => {
    assertTestDatabase(process.env.DATABASE_URL);
    assertTestDatabase(composeUrl());
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DATABASE}"`);
    await admin.$executeRawUnsafe(`CREATE DATABASE "${DATABASE}"`);
    // Far from UTC on purpose: the match must not depend on the time zone of the connection.
    await admin.$executeRawUnsafe(
      `ALTER DATABASE "${DATABASE}" SET timezone TO 'Asia/Ho_Chi_Minh'`,
    );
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

  it('E13 marks only the accounts whose present lock is an emergency lock, and changes nothing else', async () => {
    const [first, second] = ['2026-12-18T17:30:15.120Z', '2026-12-19T09:00:00.007Z'];
    // A: locked in an emergency, still locked. B: opened since. C: opened, then locked by hand.
    // D: locked by hand. E: locked by the system on the resignation.
    await insertUser('a-emergency', 'LOCKED', first);
    await insertLine('EMERGENCY_LOCK', 'a-emergency', { status: 'LOCKED', lockedAt: first });
    await insertUser('b-reopened', 'ACTIVE', null);
    await insertLine('EMERGENCY_LOCK', 'b-reopened', { status: 'LOCKED', lockedAt: first });
    await insertLine('UPDATE', 'b-reopened', { status: 'ACTIVE', lockedAt: null });
    await insertUser('c-relocked', 'LOCKED', second);
    await insertLine('EMERGENCY_LOCK', 'c-relocked', { status: 'LOCKED', lockedAt: first });
    await insertLine('UPDATE', 'c-relocked', { status: 'ACTIVE', lockedAt: null });
    await insertLine('UPDATE', 'c-relocked', { status: 'LOCKED', lockedAt: second });
    await insertUser('d-by-hand', 'LOCKED', first);
    await insertLine('UPDATE', 'd-by-hand', { status: 'LOCKED', lockedAt: first });
    // Another account, and another kind of object, with the very same moment in the log.
    await insertLine('EMERGENCY_LOCK', 'd-by-hand', { lockedAt: first }, 'EMPLOYEE');
    await insertUser('e-resigned', 'LOCKED', second);
    await insertLine('UPDATE', 'e-resigned', { status: 'LOCKED', lockedAt: second });
    const [users, lines] = [await readUsers(), await readLines()];

    cpSync(
      path.join(PRISMA_DIR, 'migrations', MIGRATION),
      path.join(earlierDir, 'migrations', MIGRATION),
      { recursive: true },
    );
    deploy(earlierDir);

    expect(users).toHaveLength(5);
    expect(await readUsers()).toEqual(
      users.map(({ id, row }) => ({
        id,
        row: { ...row, isEmergencyLocked: id === 'a-emergency' },
      })),
    );
    expect(await readLines()).toEqual(lines);
  }, 120_000);

  it('E14 lets the previous backend create, lock and unlock accounts, none of them marked', async () => {
    await insertUser('f-created', 'ACTIVE', null);
    await insertUser('g-locked', 'ACTIVE', null);
    await prisma.$executeRaw`
      UPDATE "users" SET "status" = 'LOCKED', "lockedAt" = '2026-12-25 02:00:00', "lockedById" = 'f-created'
      WHERE "id" = 'g-locked' AND "status" = 'ACTIVE'`;
    const lockedMark = await isMarked('g-locked');
    const opened = await prisma.$executeRaw`
      UPDATE "users" SET "status" = 'ACTIVE', "lockedAt" = NULL, "lockedById" = NULL,
             "passwordHash" = 'new', "mustChangePassword" = true
      WHERE "id" = 'g-locked' AND "status" = 'LOCKED'`;

    expect(await isMarked('f-created')).toBe(false);
    expect(lockedMark).toBe(false);
    expect(opened).toBe(1);
  });

  it('E13 then refuses to unlock only the marked account', async () => {
    deploy(PRISMA_DIR);
    const credentials = new UserCredentialsService(prisma as PrismaService);
    const password = { passwordHash: 'new', validUntil: new Date('2027-01-01T00:00:00.000Z') };

    expect(await credentials.unlock(prisma, 'a-emergency', password)).toBe(false);
    expect(await credentials.unlock(prisma, 'c-relocked', password)).toBe(true);
    expect(await credentials.unlock(prisma, 'd-by-hand', password)).toBe(true);
    expect(await isMarked('a-emergency')).toBe(true);
  }, 120_000);
});
