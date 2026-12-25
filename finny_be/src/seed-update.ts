import { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { parseSeedUpdateArgs } from './modules/seed-update/seed-update-args';
import { composeSeedUpdateReport } from './modules/seed-update/seed-update-report';
import { SeedUpdateService } from './modules/seed-update/seed-update.service';

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** The settings are read, and checked, as the module is loaded: here, so that an error is told. */
const startApplication = async (): Promise<INestApplicationContext> => {
  try {
    const { SeedUpdateCommandModule } =
      await import('./modules/seed-update/seed-update-command.module');
    // Told to throw: by default it ends the process itself.
    return await NestFactory.createApplicationContext(SeedUpdateCommandModule, {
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
  process.exitCode = 1;
});
