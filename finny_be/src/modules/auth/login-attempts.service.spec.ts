import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { TEnv } from '../../config/env.schema';
import { FakeRedis } from '../../testing/fake-redis';
import { LoginAttemptsService } from './login-attempts.service';

const MAX_ATTEMPTS = 3;
const LOCK_MINUTES = 15;
const LOCK_SECONDS = LOCK_MINUTES * 60;
const settings: Partial<TEnv> = {
  LOGIN_MAX_ATTEMPTS: MAX_ATTEMPTS,
  LOGIN_LOCK_MINUTES: LOCK_MINUTES,
};

const email = 'ada@example.com';
const otherEmail = 'grace@example.com';

describe('LoginAttemptsService', () => {
  let now: number;
  let redis: FakeRedis;
  let service: LoginAttemptsService;

  const advance = (seconds: number): void => {
    now += seconds * 1000;
  };
  /** Registers `times` failures in a row and returns what each one answered. */
  const fail = async (address: string, times: number): Promise<number[]> => {
    const answers: number[] = [];
    for (let attempt = 0; attempt < times; attempt += 1) {
      answers.push(await service.registerFailure(address));
    }
    return answers;
  };

  beforeEach(() => {
    now = Date.parse('2026-01-01T00:00:00.000Z');
    redis = new FakeRedis(() => now);
    service = new LoginAttemptsService(
      redis as unknown as Redis,
      { get: (key: keyof TEnv) => settings[key] } as unknown as ConfigService<TEnv, true>,
    );
  });

  it('does not lock while the failures stay below the maximum', async () => {
    expect(await fail(email, MAX_ATTEMPTS - 1)).toEqual([0, 0]);
    expect(await service.getLockSeconds(email)).toBe(0);
  });

  it('locks on the failure that reaches the maximum and answers the lock time in seconds', async () => {
    expect(await fail(email, MAX_ATTEMPTS)).toEqual([0, 0, LOCK_SECONDS]);
    expect(await service.getLockSeconds(email)).toBe(LOCK_SECONDS);
  });

  it('counts the lock down and lifts it by itself after LOGIN_LOCK_MINUTES', async () => {
    await fail(email, MAX_ATTEMPTS);

    advance(LOCK_SECONDS - 60);
    expect(await service.getLockSeconds(email)).toBe(60);

    advance(60);
    expect(await service.getLockSeconds(email)).toBe(0);
    // The failures that caused the lock are gone with it: the count starts over.
    expect(await fail(email, MAX_ATTEMPTS - 1)).toEqual([0, 0]);
  });

  it('forgets failures LOGIN_LOCK_MINUTES after the first one, however recent the last one is', async () => {
    await fail(email, 1);
    advance(LOCK_SECONDS - 60);
    await fail(email, 1);

    advance(120);

    // A window that restarted on the second failure would make this the third one, and lock.
    expect(await fail(email, 1)).toEqual([0]);
    expect(await service.getLockSeconds(email)).toBe(0);
  });

  it('reset gives every attempt back, as after a successful login', async () => {
    await fail(email, MAX_ATTEMPTS - 1);

    await service.reset(email);

    expect(await fail(email, MAX_ATTEMPTS - 1)).toEqual([0, 0]);
  });

  it('reset lifts a lock', async () => {
    await fail(email, MAX_ATTEMPTS);

    await service.reset(email);

    expect(await service.getLockSeconds(email)).toBe(0);
  });

  it('counts each address on its own', async () => {
    await fail(email, MAX_ATTEMPTS - 1);

    expect(await fail(otherEmail, 1)).toEqual([0]);
    expect(await fail(email, 1)).toEqual([LOCK_SECONDS]);
    expect(await service.getLockSeconds(otherEmail)).toBe(0);
  });

  it('never sends the address itself to Redis: its keys carry a hash', async () => {
    await fail(email, MAX_ATTEMPTS);
    await service.getLockSeconds(email);
    await service.reset(email);

    const sent = redis.commands.flat();
    expect(sent).not.toHaveLength(0);
    expect(sent.filter((argument) => argument.includes(email))).toEqual([]);
  });
});
