import { Type } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/database/prisma.service';
import { LarkService } from '../../src/lark/lark.service';
import { IMailMessage } from '../../src/mail/mail-transport';
import { MailService } from '../../src/mail/mail.service';
import { REDIS_CLIENT } from '../../src/redis/redis.constants';
import { createApi, IApi } from './api';
import { resetDatabase } from './database';
import { FakeLark } from './fake-lark';
import { ProbeController } from './probe.controller';

export interface ITestApp {
  /** Calls under `/api/v1`. */
  api: IApi;
  /** Calls from the root, for what is not versioned (`/api/health`). */
  root: IApi;
  /** `http://127.0.0.1:<port>/api/v1`, for a call the JSON helpers cannot make (a file upload). */
  baseUrl: string;
  prisma: PrismaService;
  /** The client of the application. Its data outlives a test: touch only keys of your own emails. */
  redis: Redis;
  /** Every mail the application sent, oldest first. Nothing leaves the process. */
  outbox: IMailMessage[];
  /** Addresses the mail server refuses for now: sending to one of them fails. */
  refusedAddresses: Set<string>;
  /** Lark, as far as the application knows: what it was sent, and how it answers. */
  lark: FakeLark;
  /** A provider of the running application, to call a service without going through HTTP. */
  get<T>(provider: Type<T>): T;
  close(): Promise<void>;
}

/**
 * Starts the real application (`AppModule`, the same setup as `main.ts`) on a free port, against
 * the Postgres and Redis of the test stack, with an empty database. Only the two services that
 * reach other systems are replaced: mails are collected in `outbox`, and Lark is `lark`.
 */
export const startApp = async (): Promise<ITestApp> => {
  const outbox: IMailMessage[] = [];
  const refusedAddresses = new Set<string>();
  const lark = new FakeLark();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: [ProbeController],
  })
    .overrideProvider(MailService)
    .useValue({
      send: (message: IMailMessage): Promise<void> => {
        if (refusedAddresses.has(message.to)) {
          return Promise.reject(new Error('The mail server refused the message'));
        }
        outbox.push(message);
        return Promise.resolve();
      },
    })
    .overrideProvider(LarkService)
    .useValue(lark)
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
    baseUrl: `${url}/api/v1`,
    prisma,
    redis: app.get<Redis>(REDIS_CLIENT),
    outbox,
    refusedAddresses,
    lark,
    get: (provider) => app.get(provider),
    close: () => app.close(),
  };
};
