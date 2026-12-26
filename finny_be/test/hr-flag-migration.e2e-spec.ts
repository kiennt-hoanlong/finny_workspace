import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { assertTestDatabase } from './support/database';

const ROOT = path.join(__dirname, '..');
const PRISMA_DIR = path.join(ROOT, 'prisma');
const MIGRATIONS = [
  '20261226090000_fin01_department_hr_flag',
  '20261226090100_fin01_payroll_confirmer_role',
];
/** A database of its own: the one of the suite is already past the migrations. */
const DATABASE = 'finny_hr_flag_test';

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

/**
 * TASK-1353, H74: the two migrations only add. The data already there keeps its meaning, no
 * department is marked by them, and the backend before this release still writes its requests.
 */
describe('TASK-1353 H74: the migrations of the HR mark and of the confirming role', () => {
  const admin = new PrismaClient();
  const prisma = new PrismaClient({ datasourceUrl: composeUrl() });
  const earlierDir = mkdtempSync(path.join(tmpdir(), 'finny-prisma-'));

  beforeAll(async () => {
    assertTestDatabase(process.env.DATABASE_URL);
    assertTestDatabase(composeUrl());
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DATABASE}"`);
    await admin.$executeRawUnsafe(`CREATE DATABASE "${DATABASE}"`);
    cpSync(PRISMA_DIR, earlierDir, { recursive: true });
    for (const name of readdirSync(path.join(earlierDir, 'migrations'))) {
      if (name >= (MIGRATIONS[0] ?? '') && name !== 'migration_lock.toml') {
        rmSync(path.join(earlierDir, 'migrations', name), { recursive: true });
      }
    }
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DATABASE}"`);
    await admin.$disconnect();
    rmSync(earlierDir, { recursive: true });
  });

  it('marks no department, keeps the director of old requests, and still takes a row of the backend before', async () => {
    deploy(earlierDir);
    await prisma.$executeRaw`
      INSERT INTO "companies" ("id", "code", "name", "updatedAt")
      VALUES ('hl', 'HL', 'Hoàn Long', now())`;
    await prisma.$executeRaw`
      INSERT INTO "users" ("id", "email", "name", "passwordHash", "updatedAt")
      VALUES ('u-ns', 'nhansu@hoanlong.vn', 'Trưởng bộ phận nhân sự', 'x', now())`;
    await prisma.$executeRaw`
      INSERT INTO "departments" ("id", "companyId", "code", "name", "updatedAt")
      VALUES ('d-ns', 'hl', 'NS', 'Bộ phận Nhân sự', now()),
             ('d-kd', 'hl', 'KD', 'Bộ phận Kinh doanh', now())`;
    await prisma.$executeRaw`
      INSERT INTO "employees" ("id", "companyId", "code", "fullName", "departmentId", "updatedAt")
      VALUES ('e-1', 'hl', 'NV001', 'A', 'd-kd', now()),
             ('e-2', 'hl', 'NV002', 'B', 'd-kd', now()),
             ('e-3', 'hl', 'NV003', 'C', 'd-kd', now())`;
    const insertOldRequest = (id: string, employeeId: string, role: string) =>
      prisma.$executeRaw`
        INSERT INTO "payroll_account_requests"
          ("id", "employeeId", "kind", "approverRole", "approverCompanyId", "submittedById")
        VALUES (${id}, ${employeeId}, 'REMOVE', ${role}::"CompanyRole", 'hl', 'u-ns')`;
    await insertOldRequest('r-ceo', 'e-1', 'CEO');
    await insertOldRequest('r-ktt', 'e-2', 'CHIEF_ACCOUNTANT');

    for (const migration of MIGRATIONS) {
      cpSync(
        path.join(PRISMA_DIR, 'migrations', migration),
        path.join(earlierDir, 'migrations', migration),
        { recursive: true },
      );
    }
    deploy(earlierDir);
    // What the backend before this release still writes: it knows neither new column.
    await insertOldRequest('r-old-backend', 'e-3', 'CHIEF_ACCOUNTANT');

    expect(
      await prisma.$queryRaw`
        SELECT "code", "isHrDepartment" FROM "departments" ORDER BY "code"`,
    ).toEqual([
      { code: 'KD', isHrDepartment: false },
      { code: 'NS', isHrDepartment: false },
    ]);
    expect(
      await prisma.$queryRaw`
        SELECT "id", "approverRole"::text AS "approverRole", "confirmerRole"::text AS "confirmerRole"
        FROM "payroll_account_requests" ORDER BY "id"`,
    ).toEqual([
      { id: 'r-ceo', approverRole: 'CEO', confirmerRole: 'CEO' },
      { id: 'r-ktt', approverRole: 'CHIEF_ACCOUNTANT', confirmerRole: null },
      { id: 'r-old-backend', approverRole: 'CHIEF_ACCOUNTANT', confirmerRole: null },
    ]);
  }, 120_000);

  it('lets this release write a request without the old column, and one marked department a company', async () => {
    await prisma.$executeRaw`
      UPDATE "payroll_account_requests" SET "status" = 'WITHDRAWN' WHERE "employeeId" = 'e-1'`;
    await prisma.$executeRaw`
      INSERT INTO "payroll_account_requests"
        ("id", "employeeId", "kind", "confirmerRole", "approverCompanyId", "submittedById")
      VALUES ('r-new', 'e-1', 'REMOVE', 'HR_HEAD', 'hl', 'u-ns')`;
    await prisma.$executeRaw`UPDATE "departments" SET "isHrDepartment" = true WHERE "id" = 'd-ns'`;

    await expect(
      prisma.$executeRaw`UPDATE "departments" SET "isHrDepartment" = true WHERE "id" = 'd-kd'`,
    ).rejects.toThrow();
    expect(
      await prisma.$queryRaw`
        SELECT "approverRole"::text AS "approverRole" FROM "payroll_account_requests"
        WHERE "id" = 'r-new'`,
    ).toEqual([{ approverRole: 'CEO' }]);
  });
});
