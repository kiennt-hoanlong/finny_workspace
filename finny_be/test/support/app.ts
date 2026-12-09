import { Type } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/database/prisma.service';
import { IMailMessage, MailService } from '../../src/mail/mail.service';
import { createApi, IApi } from './api';
import { resetDatabase } from './database';
import { ProbeController } from './probe.controller';

export interface ITestApp {
  /** Calls under `/api/v1`. */
  api: IApi;
  /** Calls from the root, for what is not versioned (`/api/health`). */
  root: IApi;
  prisma: PrismaService;
  /** Every mail the application sent, oldest first. Nothing leaves the process. */
  outbox: IMailMessage[];
  /** A provider of the running application, to call a service without going through HTTP. */
  get<T>(provider: Type<T>): T;
  close(): Promise<void>;
}

/**
 * Starts the real application (`AppModule`, the same setup as `main.ts`) on a free port, against
 * the Postgres and Redis of the test stack, with an empty database. Only the mail transport is
 * replaced: mails are collected in `outbox`.
 */
export const startApp = async (): Promise<ITestApp> => {
  const outbox: IMailMessage[] = [];
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: [ProbeController],
  })
    .overrideProvider(MailService)
    .useValue({
      send: (message: IMailMessage): Promise<void> => {
        outbox.push(message);
        return Promise.resolve();
      },
    })
    .compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>({ bufferLogs: true });
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const url = await app.getUrl();
  const prisma = app.get(PrismaService);
  await resetDatabase(prisma);

  return {
    api: createApi(`${url}/api/v1`),
    root: createApi(url),
    prisma,
    outbox,
    get: (provider) => app.get(provider),
    close: () => app.close(),
  };
};
