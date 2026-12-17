import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { EAccountType, EManualControlLevel } from '@finny/shared';
import { PrismaClient } from '@prisma/client';
import { assertTestDatabase, resetDatabase } from './support/database';

const ROOT = path.join(__dirname, '..');
const MIGRATION = path.join(
  ROOT,
  'prisma/migrations/20261217090000_fin02_seed_accounts/migration.sql',
);
const SEEDED = 195;

/** Runs the migration's SQL as Postgres runs it on deploy; the second run is E11. */
const runSeed = (): void => {
  assertTestDatabase(process.env.DATABASE_URL);
  execFileSync(
    path.join(ROOT, 'node_modules/.bin/prisma'),
    ['db', 'execute', '--file', MIGRATION, '--url', process.env.DATABASE_URL ?? ''],
    { cwd: ROOT, stdio: 'pipe', timeout: 60_000 },
  );
};

describe('FIN-02 seeded chart of accounts (system-jobs Dữ liệu nạp sẵn)', () => {
  const prisma = new PrismaClient();

  const byCode = async (code: string) =>
    prisma.account.findFirstOrThrow({
      where: { code, companyId: null },
      include: { parent: { select: { code: true } } },
    });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('H14, H15 put every account of the file in the shared chart, under its parent', async () => {
    runSeed();

    expect(await prisma.account.count({ where: { companyId: null, isStandard: true } })).toBe(
      SEEDED,
    );
    expect(await byCode('1111')).toMatchObject({ level: 2, parent: { code: '111' } });
    expect(await byCode('21511')).toMatchObject({ level: 3 });
    expect((await byCode('136')).postingLocked).toBe(true);
    expect((await byCode('1121')).manualControlLevel).toBe(EManualControlLevel.Sensitive);
    expect((await byCode('6427')).manualControlLevel).toBe(EManualControlLevel.Free);
  });

  it('QT-08 tracks in 1111 and 1121 the foreign currency their parents track', async () => {
    runSeed();

    expect((await byCode('1111')).tracksForeignCurrency).toBe(true);
    expect((await byCode('1121')).tracksForeignCurrency).toBe(true);
  });

  it('E11 adds nothing when it runs again', async () => {
    runSeed();
    runSeed();

    const codes = await prisma.account.groupBy({
      by: ['code'],
      where: { companyId: null },
      _count: { code: true },
    });
    expect(codes).toHaveLength(SEEDED);
    expect(codes.every(({ _count }) => _count.code === 1)).toBe(true);
  });

  it('leaves a shared account already in the chart as it is', async () => {
    await prisma.account.create({
      data: { code: '111', name: 'Tiền mặt tự mở', level: 1, type: EAccountType.Asset },
    });

    runSeed();

    expect((await byCode('111')).name).toBe('Tiền mặt tự mở');
    expect(await byCode('1111')).toMatchObject({ parent: { code: '111' } });
  });
});
