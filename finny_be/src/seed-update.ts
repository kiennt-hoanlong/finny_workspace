import { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { parseSeedUpdateArgs } from './modules/seed-update/seed-update-args';
import { composeSeedUpdateReport } from './modules/seed-update/seed-update-report';
import { SeedUpdateService } from './modules/seed-update/seed-update.service';

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * The application without its HTTP server, and without the scheduled jobs: the backend beside it runs
 * them, and this process ends at once. `AppModule` reads the settings as it is loaded, so after that.
 */
const startApplication = async (): Promise<INestApplicationContext> => {
  try {
    process.env.SCHEDULED_JOBS_ENABLED = 'false';
    const { AppModule } = await import('./app.module');
    // Told to throw: by default it ends the process itself.
    return await NestFactory.createApplicationContext(AppModule, {
      logger: ['error', 'warn'],
      abortOnError: false,
    });
  } catch (error) {
    throw new Error(
      `LỖI: không khởi động được lệnh. Chưa ghi gì vào database. Chi tiết: ${messageOf(error)}`,
      { cause: error },
    );
  }
};

/** Runs on the server by hand (docs/operations.md, mục 13). Prints to the terminal, which is no log. */
async function main(): Promise<void> {
  const options = parseSeedUpdateArgs(process.argv.slice(2));
  const app = await startApplication();
  try {
    const report = composeSeedUpdateReport(await app.get(SeedUpdateService).run(options));
    report.lines.forEach((line) => process.stdout.write(`${line}\n`));
    process.exitCode = report.exitCode;
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${messageOf(error)}\n`);
  // An application that did not start leaves its connection to Redis open: the process would stay.
  process.exit(1);
});
