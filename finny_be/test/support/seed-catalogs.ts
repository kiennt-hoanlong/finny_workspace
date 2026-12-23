import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { assertTestDatabase } from './database';

const ROOT = path.join(__dirname, '../..');

/** The migrations that load the catalogues of FIN-02, in the order a deploy runs them. */
export const SEED_MIGRATIONS = {
  accounts: '20261217090000_fin02_seed_accounts',
  sampleEntries: '20261222090000_fin02_seed_sample_entries',
  reportLines: '20261223090100_fin02_seed_report_lines',
  cashFlowMappings: '20261223090200_fin02_seed_cash_flow_mappings',
} as const;

/**
 * Runs the SQL of migrations as a deploy does, in one go: `resetDatabase` empties the chart of
 * accounts, and with it every catalogue that points to it.
 */
export const runMigrations = (names: readonly string[]): void => {
  assertTestDatabase(process.env.DATABASE_URL);
  const folder = mkdtempSync(path.join(tmpdir(), 'finny-seed-'));
  const file = path.join(folder, 'seed.sql');
  try {
    writeFileSync(
      file,
      names
        .map((name) =>
          readFileSync(path.join(ROOT, 'prisma/migrations', name, 'migration.sql'), 'utf8'),
        )
        .join('\n'),
    );
    execFileSync(
      path.join(ROOT, 'node_modules/.bin/prisma'),
      ['db', 'execute', '--file', file, '--url', process.env.DATABASE_URL ?? ''],
      { cwd: ROOT, stdio: 'pipe', timeout: 60_000 },
    );
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};

/** 195 accounts, 56 sample entries, 174 report lines with 151 accounts, 84 mapping rows. */
export const seedCatalogs = (): void => runMigrations(Object.values(SEED_MIGRATIONS));
