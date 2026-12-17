/**
 * Writes the migration that seeds the chart of accounts from the BA's file (FIN-02 system-jobs,
 * Dữ liệu nạp sẵn). A deploy runs migrations, not the seed, so the chart ships as a migration.
 *
 *   pnpm exec ts-node prisma/generate-account-seed.ts <migration folder name>
 *
 * A new file from the BA goes into a new migration: a merged one is never edited.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  composeSeedSql,
  parseCsv,
  toSeedAccounts,
} from '../src/modules/accounts/account-seed.rules';

const SOURCE = path.join(__dirname, 'seed-data', 'nap-san-tai-khoan-tt99.csv');

const folder = process.argv[2];
if (!folder) {
  throw new Error('Usage: ts-node prisma/generate-account-seed.ts <migration folder name>');
}

const { accounts, inherited } = toSeedAccounts(parseCsv(readFileSync(SOURCE, 'utf8')));
const notes = inherited.map(
  ({ code, fields }) => `--   ${code}: ${fields.join(', ')} switched on from its parent (QT-08)`,
);
const header = [
  `-- FIN-02: the chart of accounts of Circular 99, ${accounts.length} standard shared accounts,`,
  '-- generated from prisma/seed-data/nap-san-tai-khoan-tt99.csv by prisma/generate-account-seed.ts.',
  '-- A code already in the chart as a shared account is left as it is.',
  ...(notes.length > 0
    ? ['-- Rows the file left without a dimension of their parent:', ...notes]
    : []),
  '',
];
const target = path.join(__dirname, 'migrations', folder);
mkdirSync(target, { recursive: true });
writeFileSync(
  path.join(target, 'migration.sql'),
  `${header.join('\n')}${composeSeedSql(accounts)}\n`,
);
process.stdout.write(`${accounts.length} accounts, ${inherited.length} inherited rows\n`);
