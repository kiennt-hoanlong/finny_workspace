import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { parseCsv } from '../src/modules/accounts/account-seed.rules';
import { toSeedCashFlowMappings } from '../src/modules/cash-flow-mappings/cash-flow-mapping-seed.rules';
import {
  toSeedReportLineAccounts,
  toSeedReportLines,
} from '../src/modules/report-lines/report-line-seed.rules';
import { resetDatabase } from './support/database';
import { runMigrations, SEED_MIGRATIONS, seedCatalogs } from './support/seed-catalogs';

const read = (name: string): string[][] =>
  parseCsv(readFileSync(path.join(__dirname, '../prisma/seed-data', name), 'utf8'));

/** Order does not matter to the comparison: the database gives none. */
const asSet = (rows: readonly object[]): Set<string> =>
  new Set(rows.map((row) => JSON.stringify(row)));

const { accounts, sampleEntries, reportLines, cashFlowMappings } = SEED_MIGRATIONS;

describe('FIN-02 seeded report lines and cash flow mapping (US-10)', () => {
  const prisma = new PrismaClient();

  const readReportLines = async () =>
    (
      await prisma.reportLine.findMany({
        where: { code: { not: { startsWith: 'Z' } } },
        include: { parent: { select: { code: true } } },
      })
    ).map((line) => ({
      template: line.template,
      sortOrder: line.sortOrder,
      code: line.code,
      name: line.name,
      isTotal: line.isTotal,
      formula: line.formula,
      isNegative: line.isNegative,
      parentCode: line.parent?.code ?? null,
    }));

  const readAccounts = async () =>
    (
      await prisma.reportLineAccount.findMany({
        where: { isSeeded: true },
        select: {
          reportLine: { select: { template: true, code: true } },
          account: { select: { code: true } },
          method: true,
          contraAccount: { select: { code: true } },
          sign: true,
          term: true,
        },
      })
    ).map((row) => ({
      template: row.reportLine.template,
      code: row.reportLine.code,
      accountCode: row.account?.code ?? null,
      method: row.method,
      contraAccountCode: row.contraAccount?.code ?? null,
      sign: row.sign,
      term: row.term,
    }));

  const readMappings = async () =>
    (
      await prisma.cashFlowMapping.findMany({
        where: { isSeeded: true, updatedById: null },
        select: {
          direction: true,
          contraAccount: { select: { code: true } },
          sampleEntry: { select: { code: true } },
          reportLine: { select: { code: true } },
        },
      })
    ).map((row) => ({
      direction: row.direction,
      accountCode: row.contraAccount.code,
      entryCode: row.sampleEntry?.code ?? null,
      lineCode: row.reportLine?.code ?? null,
    }));

  const counts = async () => [
    (await readReportLines()).length,
    await prisma.reportLineAccount.count(),
    await prisma.cashFlowMapping.count(),
  ];

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await resetDatabase(prisma);
    await prisma.$disconnect();
  });

  it('H01, H02, H03 load the three files, row by row', async () => {
    seedCatalogs();

    const lines = await readReportLines();
    expect(lines).toHaveLength(174);
    expect(asSet(lines)).toEqual(asSet(toSeedReportLines(read('nap-san-mau-bao-cao.csv'))));
    const rows = await readAccounts();
    expect(rows).toHaveLength(151);
    expect(asSet(rows)).toEqual(
      asSet(toSeedReportLineAccounts(read('nap-san-dong-gan-chi-tieu.csv'))),
    );
    const mappings = await readMappings();
    expect(mappings).toHaveLength(84);
    expect(asSet(mappings)).toEqual(
      asSet(toSeedCashFlowMappings(read('nap-san-anh-xa-luu-chuyen-tien.csv'))),
    );
  });

  it('H02 leaves 28 lines and line 60 of B03 without an account (QT-24 c, QT-91 c)', async () => {
    seedCatalogs();

    const empty = await prisma.reportLine.findMany({
      where: { isTotal: false, accounts: { none: {} }, code: { not: { startsWith: 'Z' } } },
      select: { template: true, code: true },
    });
    const codesOf = (template: string) =>
      empty.filter((line) => line.template === template).map(({ code }) => code);

    expect(codesOf('B01')).toHaveLength(25);
    expect(codesOf('B02').sort()).toEqual(['21', '70', '71']);
    expect(codesOf('B03')).toEqual(['60']);
  });

  it('E01 runs again without adding a row or undoing an edit', async () => {
    seedCatalogs();
    const mapping = await prisma.cashFlowMapping.findFirstOrThrow({
      where: { direction: 'OUTFLOW', contraAccount: { code: '331' } },
    });
    const line07 = await prisma.reportLine.findUniqueOrThrow({
      where: { template_code: { template: 'B03', code: '07' } },
    });
    await prisma.cashFlowMapping.update({
      where: { id: mapping.id },
      data: { reportLineId: line07.id },
    });
    const row = await prisma.reportLineAccount.findFirstOrThrow({
      where: {
        reportLine: { template: 'B02', code: '01' },
        method: 'CREDIT_TURNOVER_EXCL_CLOSING',
      },
    });
    await prisma.reportLineAccount.update({
      where: { id: row.id },
      data: { method: 'CREDIT_TURNOVER' },
    });

    runMigrations([reportLines, cashFlowMappings]);

    expect(await counts()).toEqual([174, 151, 84]);
    expect(
      (await prisma.cashFlowMapping.findUniqueOrThrow({ where: { id: mapping.id } })).reportLineId,
    ).toBe(line07.id);
    expect(
      (await prisma.reportLineAccount.findUniqueOrThrow({ where: { id: row.id } })).method,
    ).toBe('CREDIT_TURNOVER');
  });

  it('E02 leaves out the rows of an account that is gone, and loads the rest', async () => {
    runMigrations([accounts, sampleEntries]);
    await prisma.account.deleteMany({ where: { code: '419' } });

    runMigrations([reportLines, cashFlowMappings]);

    expect(await counts()).toEqual([174, 150, 83]);
  });

  it('E02 does not load a row made for a sample entry that is gone as one for every entry', async () => {
    runMigrations([accounts, sampleEntries]);
    await prisma.sampleEntryLine.deleteMany({ where: { sampleEntry: { code: 'NV051' } } });
    await prisma.sampleEntry.deleteMany({ where: { code: 'NV051' } });

    runMigrations([reportLines, cashFlowMappings]);

    expect(await counts()).toEqual([174, 151, 83]);
    const interest = await prisma.cashFlowMapping.findMany({
      where: { contraAccount: { code: '515' } },
      select: { sampleEntryId: true, reportLine: { select: { code: true } } },
    });
    expect(interest).toEqual([{ sampleEntryId: null, reportLine: { code: '27' } }]);
  });

  it('E03 the database refuses an account missing, or named, against the method', async () => {
    seedCatalogs();
    const line = await prisma.reportLine.findUniqueOrThrow({
      where: { template_code: { template: 'B01', code: '134' } },
    });
    const account = await prisma.account.findFirstOrThrow({ where: { code: '131' } });

    await expect(
      prisma.reportLineAccount.create({ data: { reportLineId: line.id, method: 'DEBIT_BALANCE' } }),
    ).rejects.toThrow(/report_line_accounts_account_check/);
    await expect(
      prisma.reportLineAccount.create({
        data: { reportLineId: line.id, accountId: account.id, method: 'CASH_FLOW_LINE' },
      }),
    ).rejects.toThrow(/report_line_accounts_account_check/);
  });
});
