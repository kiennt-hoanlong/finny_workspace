import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { larkEnvSchema } from './config/env.schema';
import { checkLarkFields, reportLarkAnswer } from './lark/lark-check';
import { LarkModule } from './lark/lark.module';
import { LarkService } from './lark/lark.service';

/**
 * Only what talks to Lark: the check reads the settings of the server as they are, also when the
 * rest of them would keep the application from starting, and opens no database.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: (config) => larkEnvSchema.parse(config) }),
    LarkModule,
  ],
})
class LarkCheckModule {}

/** Runs on the server by hand. Prints to the terminal of whoever runs it, which is not a log. */
const print = (text: string): void => {
  process.stdout.write(`${text}\n`);
};

/**
 * FIN-04 "Kết nối": checks the connection to Lark the server is set up with (`LARK_APP_ID`,
 * `LARK_APP_SECRET`): that both are filled in, and that Lark accepts them. See docs/operations.md.
 */
async function main(): Promise<number> {
  const app = await NestFactory.createApplicationContext(LarkCheckModule, {
    logger: ['error', 'warn'],
  });
  try {
    const { LARK_APP_ID: appId, LARK_APP_SECRET: appSecret } = larkEnvSchema.parse(process.env);
    const wrong = checkLarkFields(appId, appSecret);
    const report =
      wrong ??
      reportLarkAnswer(
        await app
          .get(LarkService)
          .checkConnection()
          .then(
            () => null,
            (error: unknown) => error,
          ),
      );
    report.lines.forEach(print);
    return report.exitCode;
  } finally {
    await app.close();
  }
}

void main().then(
  (exitCode) => {
    // Not left to the event loop: a connection that did not close would keep the terminal waiting.
    process.exit(exitCode);
  },
  (error: unknown) => {
    process.stderr.write(`${String(error)}\n`);
    process.exit(1);
  },
);
