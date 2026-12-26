import { NestFactory } from '@nestjs/core';
import { AdminCommandAppModule } from './admin-command-app.module';
import { runAdminCommand } from './modules/admin-command/admin-command.runner';

/** Runs on the server by hand, without an HTTP server: see docs/operations.md, 14. */
void runAdminCommand(process.argv.slice(2), () =>
  NestFactory.createApplicationContext(AdminCommandAppModule, { logger: ['error', 'warn'] }),
).then((exitCode) => {
  // Not left to the event loop: a connection that did not close would keep the terminal waiting.
  process.exit(exitCode);
});
