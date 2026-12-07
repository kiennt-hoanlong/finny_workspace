import { execFileSync } from 'node:child_process';
import path from 'node:path';
import './support/env';
import { assertTestDatabase } from './support/database';

const PACKAGE_ROOT = path.resolve(__dirname, '..');

/** Runs once before the suite: every migration, in order, the way a deploy applies them. */
export default function globalSetup(): void {
  assertTestDatabase(process.env.DATABASE_URL);
  try {
    execFileSync(path.join(PACKAGE_ROOT, 'node_modules/.bin/prisma'), ['migrate', 'deploy'], {
      cwd: PACKAGE_ROOT,
      env: process.env,
      stdio: 'pipe',
    });
  } catch (error) {
    const output =
      error instanceof Error && 'stderr' in error ? String(error.stderr) : String(error);
    throw new Error(
      `Could not migrate the test database. Is the test stack up?\n` +
        `  docker compose -f docker-compose.test.yml up -d --wait   (at the repository root)\n\n${output}`,
      { cause: error },
    );
  }
}
