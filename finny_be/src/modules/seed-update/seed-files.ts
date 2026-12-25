import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseCsv } from '../accounts/account-seed.rules';

/** The backend package, from `src` as from `dist`: the image holds `prisma` beside `dist`. */
const PACKAGE_ROOT = path.join(__dirname, '../../..');
const SEED_DIR = 'prisma/seed-data';
/** The BA's files after the review of 23/12/2026 (finny-tai-lieu-ba 8d57d9a). */
const NEW_VERSION = '2026-12-23';

const readRows = (file: string): string[][] => {
  const fullPath = path.join(PACKAGE_ROOT, file);
  if (!existsSync(fullPath)) {
    throw new Error(`Thiếu tệp nạp sẵn ${file}`);
  }
  return parseCsv(readFileSync(fullPath, 'utf8'));
};

/** The rows the merged migrations loaded, under their header: what a row was seeded with. */
export const readOldSeedRows = (name: string): string[][] => readRows(`${SEED_DIR}/${name}`);

/** The rows as the BA has them now, under their header: what a row should be. */
export const readNewSeedRows = (name: string): string[][] =>
  readRows(`${SEED_DIR}/${NEW_VERSION}/${name}`);
