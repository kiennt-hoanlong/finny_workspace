import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { InitialSetupService } from './modules/setup/initial-setup.service';
import { SetupError } from './modules/setup/setup-data.schema';
import { composeResendReport, composeSetupReport } from './modules/setup/setup-report';

const USAGE = `Usage:
  node dist/setup.js --data <file.json>                      first setup (FIN-01 QT-47)
  node dist/setup.js --resend <email> --run-by "<full name>"  new temporary password for an
                                                             administrator who never signed in`;

/** Runs on the server by hand. Prints to the terminal of whoever runs it, which is not a log. */
const print = (text: string): void => {
  process.stdout.write(`${text}\n`);
};

const readData = (file: string): unknown => {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as unknown;
  } catch (error) {
    throw new SetupError(`Cannot read ${file}: ${error instanceof Error ? error.message : ''}`);
  }
};

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      data: { type: 'string' },
      resend: { type: 'string' },
      'run-by': { type: 'string' },
    },
  });
  const { data: dataFile, resend } = values;
  if (!dataFile === !resend) {
    throw new SetupError(USAGE);
  }
  // The application without its HTTP server: the setup uses the same services as a request does.
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const setup = app.get(InitialSetupService);
    const report = dataFile
      ? composeSetupReport(await setup.run(readData(dataFile)))
      : composeResendReport(
          resend ?? '',
          await setup.resendTemporaryPassword({
            email: resend ?? '',
            runBy: values['run-by'] ?? '',
          }),
        );
    report.lines.forEach(print);
    process.exitCode = report.exitCode;
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof SetupError ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
