import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { assertTestDatabase, resetDatabase } from './support/database';

const ROOT = path.join(__dirname, '..');
const migration = (name: string): string =>
  path.join(ROOT, 'prisma/migrations', name, 'migration.sql');
const ACCOUNTS = migration('20261217090000_fin02_seed_accounts');
const SAMPLE_ENTRIES = migration('20261222090000_fin02_seed_sample_entries');

/** Runs a migration's SQL as Postgres runs it on deploy. */
const run = (file: string): void => {
  assertTestDatabase(process.env.DATABASE_URL);
  execFileSync(
    path.join(ROOT, 'node_modules/.bin/prisma'),
    ['db', 'execute', '--file', file, '--url', process.env.DATABASE_URL ?? ''],
    { cwd: ROOT, stdio: 'pipe', timeout: 60_000 },
  );
};

/**
 * The accounts were emptied by `resetDatabase`; Phiếu kế toán was not, and is still there from the
 * migrations of the global setup. The migration that loads it also adds columns, so it runs once.
 */
const seedAll = (): void => {
  run(ACCOUNTS);
  run(SAMPLE_ENTRIES);
};

describe('FIN-02 seeded sample transactions (QT-48 b, US-09)', () => {
  const prisma = new PrismaClient();

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('H23 loads the 56 samples of the file with their 87 lines, seeded and active', async () => {
    seedAll();

    expect(await prisma.sampleEntry.count({ where: { isSeeded: true, status: 'ACTIVE' } })).toBe(
      56,
    );
    expect(await prisma.sampleEntryLine.count()).toBe(87);
    const second = await prisma.sampleEntry.findUniqueOrThrow({
      where: { code: 'NV002' },
      include: {
        voucherType: { select: { code: true } },
        lines: {
          orderBy: { lineNo: 'asc' },
          select: {
            lineNo: true,
            debitAccount: { select: { code: true } },
            creditAccount: { select: { code: true } },
            amountMethod: true,
            description: true,
          },
        },
      },
    });
    expect(second.voucherType?.code).toBe('PKT');
    expect(second.lines).toEqual([
      expect.objectContaining({ lineNo: 1, creditAccount: { code: '3383' }, amountMethod: null }),
      expect.objectContaining({ lineNo: 2, creditAccount: { code: '3384' } }),
      expect.objectContaining({ lineNo: 3, creditAccount: { code: '3386' } }),
    ]);
  });

  it('H23 credits the service revenue of NV030 to 5113, not to its parent 511 (QT-07)', async () => {
    seedAll();

    const lines = await prisma.sampleEntryLine.findMany({
      where: { sampleEntry: { code: 'NV030' } },
      orderBy: { lineNo: 'asc' },
      select: {
        debitAccount: { select: { code: true } },
        creditAccount: { select: { code: true } },
        amountMethod: true,
      },
    });

    expect(lines).toEqual([
      {
        debitAccount: { code: '131' },
        creditAccount: { code: '5113' },
        amountMethod: 'GOODS_AMOUNT',
      },
      {
        debitAccount: { code: '131' },
        creditAccount: { code: '33311' },
        amountMethod: 'VAT_AMOUNT',
      },
    ]);
  });

  it('H23 runs again without adding a row or undoing an edit', async () => {
    seedAll();
    await prisma.sampleEntry.update({ where: { code: 'NV001' }, data: { name: 'Đã sửa' } });

    run(SAMPLE_ENTRIES);

    expect(await prisma.sampleEntry.count()).toBe(56);
    expect(await prisma.sampleEntryLine.count()).toBe(87);
    expect((await prisma.sampleEntry.findUniqueOrThrow({ where: { code: 'NV001' } })).name).toBe(
      'Đã sửa',
    );
  });

  it('R06 refuses a second code that differs only in case', async () => {
    seedAll();

    await expect(
      prisma.sampleEntry.create({ data: { code: 'nv001', name: 'Trùng mã' } }),
    ).rejects.toThrow();
  });
});
