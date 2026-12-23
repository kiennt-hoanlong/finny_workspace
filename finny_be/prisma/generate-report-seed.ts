/**
 * Writes the two migrations that seed the statements B01, B02, B03 with the accounts of their lines,
 * and the mapping of cash lines to B03, from the BA's files (FIN-02 US-10). A deploy runs
 * migrations, not the seed, so the catalogues ship as migrations.
 *
 *   pnpm exec ts-node prisma/generate-report-seed.ts <report lines folder> <mapping folder>
 *
 * A new file from the BA goes into a new migration: a merged one is never edited.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseCsv } from '../src/modules/accounts/account-seed.rules';
import {
  composeCashFlowMappingsSql,
  toSeedCashFlowMappings,
} from '../src/modules/cash-flow-mappings/cash-flow-mapping-seed.rules';
import {
  composeReportLineAccountsSql,
  composeReportLinesSql,
  toSeedReportLineAccounts,
  toSeedReportLines,
} from '../src/modules/report-lines/report-line-seed.rules';

const [, , reportFolder, mappingFolder] = process.argv;
if (!reportFolder || !mappingFolder) {
  throw new Error('Usage: ts-node prisma/generate-report-seed.ts <report folder> <mapping folder>');
}

const read = (name: string): string[][] =>
  parseCsv(readFileSync(path.join(__dirname, 'seed-data', name), 'utf8'));

const write = (folder: string, parts: readonly string[]): void => {
  const target = path.join(__dirname, 'migrations', folder);
  mkdirSync(target, { recursive: true });
  writeFileSync(path.join(target, 'migration.sql'), `${parts.join('\n')}\n`);
};

const lines = toSeedReportLines(read('nap-san-mau-bao-cao.csv'));
const accounts = toSeedReportLineAccounts(read('nap-san-dong-gan-chi-tieu.csv'));
const mappings = toSeedCashFlowMappings(read('nap-san-anh-xa-luu-chuyen-tien.csv'));

write(reportFolder, [
  `-- FIN-02 QT-24: the ${lines.length} lines of B01, B02, B03 (Circular 99) and the ${accounts.length} rows that say which`,
  '-- account each takes its figure from, generated from prisma/seed-data/nap-san-mau-bao-cao.csv and',
  '-- nap-san-dong-gan-chi-tieu.csv by prisma/generate-report-seed.ts. A row whose account is gone is',
  '-- left out and named in a WARNING (docs/operations.md mục 5).',
  composeReportLinesSql(lines),
  '',
  composeReportLineAccountsSql(accounts),
]);
write(mappingFolder, [
  `-- FIN-02 QT-90 e: the ${mappings.length} rows that send a cash line to B03, generated from`,
  '-- prisma/seed-data/nap-san-anh-xa-luu-chuyen-tien.csv by prisma/generate-report-seed.ts. A row whose',
  '-- account or sample entry is gone is left out and named in a WARNING (docs/operations.md mục 5).',
  composeCashFlowMappingsSql(mappings),
]);
process.stdout.write(
  `${lines.length} lines, ${accounts.length} accounts, ${mappings.length} mapping rows\n`,
);
