import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { TEnv } from '../../config/env.schema';
import { LoginAttemptsService } from './login-attempts.service';
import { LoginFailureWindowService } from './login-failure-window.service';

const SETTINGS: Record<string, number> = {
  LOGIN_ALERT_ATTEMPTS: 5,
  LOGIN_ALERT_WINDOW_MINUTES: 60,
};
const HASH = LoginAttemptsService.hashEmail('qc@mindra.vn');
const KEY = `login-failures:${HASH}`;
const IP = '203.0.113.10';
const never = (): Promise<never> => new Promise(() => undefined);

// What the scripts do in Redis is covered by test/login-alert.e2e-spec.ts; here is what the service
// makes of an answer, an error and a silence.
describe('LoginFailureWindowService', () => {
  const redis = { eval: jest.fn(), del: jest.fn() };
  const logged = jest.spyOn(Logger.prototype, 'error');
  const service = new LoginFailureWindowService(
    redis as unknown as Redis,
    { get: (key: string) => SETTINGS[key] } as unknown as ConfigService<TEnv, true>,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('counts under the hash of the email, never the email itself', async () => {
    redis.eval.mockResolvedValue(4);

    await expect(service.count(HASH)).resolves.toBe(4);

    expect(redis.eval).toHaveBeenCalledTimes(1);
    expect(redis.eval).toHaveBeenCalledWith(expect.any(String), 1, KEY, 3_600_000);
  });

  it('records a wrong password with its address, each one as an entry of its own', async () => {
    redis.eval.mockResolvedValue([5, 2]);

    await expect(service.record(HASH, IP)).resolves.toEqual({ count: 5, addresses: 2 });
    await service.record(HASH, IP);

    const entries = redis.eval.mock.calls.map((call: unknown[]) => call.at(-1));
    expect(redis.eval).toHaveBeenCalledWith(
      expect.any(String),
      1,
      KEY,
      3_600_000,
      5,
      expect.stringMatching(/^203\.0\.113\.10\|[0-9a-f-]{36}$/),
    );
    expect(new Set(entries).size).toBe(2);
  });

  it('refuses an answer that is not a count', async () => {
    redis.eval.mockResolvedValue(null);

    await expect(service.count(HASH)).rejects.toThrow();
    await expect(service.record(HASH, IP)).rejects.toThrow();
  });

  it.each([
    ['count', () => service.count(HASH)],
    ['record', () => service.record(HASH, IP)],
  ])('passes the error of Redis on: %s', async (_name, run) => {
    redis.eval.mockRejectedValue(new Error('READONLY'));

    await expect(run()).rejects.toThrow('READONLY');
    expect(jest.getTimerCount()).toBe(0);
  });

  it.each([
    ['count', () => service.count(HASH)],
    ['record', () => service.record(HASH, IP)],
  ])(
    'R29 gives up on a Redis that does not answer, and sends nothing again: %s',
    async (_n, run) => {
      redis.eval.mockImplementation(never);

      const outcome = expect(run()).rejects.toThrow('did not answer');
      await jest.advanceTimersByTimeAsync(1000);

      await outcome;
      expect(redis.eval).toHaveBeenCalledTimes(1);
    },
  );

  describe('forgetting emails (QT-05 h)', () => {
    it('removes what is kept of every email in one command', async () => {
      redis.del.mockResolvedValue(1);

      await service.forget(['qc@mindra.vn', 'new@mindra.vn']);

      expect(redis.del).toHaveBeenCalledTimes(1);
      expect(redis.del).toHaveBeenCalledWith(
        KEY,
        `login-failures:${LoginAttemptsService.hashEmail('new@mindra.vn')}`,
      );
      expect(logged).not.toHaveBeenCalled();
    });

    it.each([
      ['fails', () => Promise.reject(new Error('READONLY'))],
      ['does not answer', never],
    ])('R30 only logs, without the address, when Redis %s', async (_case, answer) => {
      redis.del.mockImplementation(answer);

      const outcome = expect(service.forget(['qc@mindra.vn'])).resolves.toBeUndefined();
      await jest.advanceTimersByTimeAsync(1000);

      await outcome;
      expect(logged).toHaveBeenCalledTimes(1);
      expect(logged).toHaveBeenCalledWith(expect.stringContaining(HASH));
      expect(logged).not.toHaveBeenCalledWith(expect.stringContaining('qc@mindra.vn'));
    });
  });
});
