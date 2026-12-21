import { Controller, Get } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { configureApp } from './app.setup';
import { validateEnv } from './config/env.schema';

const LIMIT = 2;
const REQUIRED_ENV = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379/0',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  PII_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  PII_HASH_KEY: Buffer.alloc(32, 2).toString('base64'),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  GCS_BUCKET: 'finny-storage',
};

@Controller('ping')
class PingController {
  @Get()
  ping(): { ok: boolean } {
    return { ok: true };
  }
}

/** The real `configureApp` and `ThrottlerGuard` over HTTP; every request comes from 127.0.0.1. */
async function startApp(trustProxy?: string): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        validate: () => validateEnv({ ...REQUIRED_ENV, TRUST_PROXY: trustProxy }),
      }),
      LoggerModule.forRoot({ pinoHttp: { level: 'silent' } }),
      ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: LIMIT }] }),
    ],
    controllers: [PingController],
    providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
  }).compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  return app;
}

describe('configureApp: client address for rate limiting', () => {
  let app: NestExpressApplication;

  const hit = async (forwardedFor: string): Promise<number> => {
    const response = await fetch(`${await app.getUrl()}/api/v1/ping`, {
      headers: { 'X-Forwarded-For': forwardedFor },
    });
    return response.status;
  };

  const hitEach = async (forwardedFor: string[]): Promise<number[]> => {
    const statuses: number[] = [];
    for (const value of forwardedFor) {
      statuses.push(await hit(value));
    }
    return statuses;
  };

  afterEach(() => app.close());

  it('gives each address forwarded by a trusted proxy its own bucket', async () => {
    app = await startApp('127.0.0.1');

    expect(await hitEach(['203.0.113.10', '203.0.113.10', '203.0.113.10'])).toEqual([
      200, 200, 429,
    ]);
    expect(await hit('203.0.113.20')).toBe(200);
  });

  it('takes the address the trusted proxy appended, not the ones a client put before it', async () => {
    app = await startApp('127.0.0.0/8');

    expect(
      await hitEach([
        '198.51.100.1, 203.0.113.10',
        '198.51.100.2, 203.0.113.10',
        '198.51.100.3, 203.0.113.10',
      ]),
    ).toEqual([200, 200, 429]);
  });

  it.each([
    ['is not set', undefined],
    ['does not list the peer', '10.0.0.0/8,192.0.2.7'],
  ])('ignores X-Forwarded-For when TRUST_PROXY %s', async (_case, trustProxy) => {
    app = await startApp(trustProxy);

    // A caller cannot get a fresh bucket by changing the header: all three count as 127.0.0.1.
    expect(await hitEach(['203.0.113.10', '203.0.113.20', '203.0.113.30'])).toEqual([
      200, 200, 429,
    ]);
  });
});
