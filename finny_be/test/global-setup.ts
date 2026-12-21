import { execFileSync } from 'node:child_process';
import path from 'node:path';
import './support/env';
import { assertTestDatabase } from './support/database';

const PACKAGE_ROOT = path.resolve(__dirname, '..');

/** The bucket of the suite in the Cloud Storage emulator; one already there is kept. */
const createTestBucket = async (): Promise<void> => {
  const endpoint = process.env.GCS_API_ENDPOINT ?? '';
  const project = process.env.GCS_PROJECT_ID ?? '';
  let response: Response;
  try {
    response = await fetch(`${endpoint}/storage/v1/b?project=${encodeURIComponent(project)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: process.env.GCS_BUCKET }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw new Error(
      `Could not reach the Cloud Storage emulator at ${endpoint}. Is the test stack up?\n` +
        `  docker compose -f docker-compose.test.yml up -d --wait   (at the repository root)`,
      { cause: error },
    );
  }
  if (!response.ok && response.status !== 409) {
    throw new Error(`The emulator did not create the test bucket: ${response.status}`);
  }
};

/**
 * Runs once before the suite: every migration, in order, the way a deploy applies them, and the
 * bucket the uploaded files go to.
 */
export default async function globalSetup(): Promise<void> {
  assertTestDatabase(process.env.DATABASE_URL);
  await createTestBucket();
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
