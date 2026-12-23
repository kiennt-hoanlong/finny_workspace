import { ELoginMethod } from '@finny/shared';
import { ConfigService } from '@nestjs/config';
import { LoginFailureReason, LoginResult, Prisma } from '@prisma/client';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { LoginAttemptsService } from './login-attempts.service';

const NOW = new Date('2026-06-01T09:05:00.000Z');
const LOCK_END = new Date('2026-06-01T09:20:00.000Z');
const SETTINGS: Record<string, number> = { LOGIN_MAX_ATTEMPTS: 5, LOGIN_LOCK_MINUTES: 15 };
const HASH = 'e'.repeat(64);
const IP = '203.0.113.10';

// What the counting statement does in the database is covered by test/login.e2e-spec.ts; here is
// what the service makes of its answer.
describe('LoginAttemptsService', () => {
  const prisma = {
    $queryRaw: jest.fn(),
    loginFailureCounter: { updateMany: jest.fn(), findMany: jest.fn() },
    loginAttempt: { create: jest.fn() },
  };
  const tx = {
    loginFailureCounter: { updateMany: jest.fn(), deleteMany: jest.fn(), findUnique: jest.fn() },
  };
  const txClient = tx as unknown as Prisma.TransactionClient;
  const config = { get: (key: string) => SETTINGS[key] } as unknown as ConfigService<TEnv, true>;
  const service = new LoginAttemptsService(prisma as unknown as PrismaService, config);
  const counted = (attempts: number, lockedUntil: Date | null = null): void => {
    prisma.$queryRaw.mockResolvedValue([{ attempts, lockedUntil }]);
  };

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('begin', () => {
    it.each([1, 4])('lets try %i check its password', async (attempts) => {
      counted(attempts);

      await expect(service.begin(HASH, IP)).resolves.toEqual({
        lockedUntil: null,
        isLast: false,
        isOverLimit: false,
      });
    });

    it('marks the try that reaches the limit: a wrong password on it locks the pair', async () => {
      counted(5);

      await expect(service.begin(HASH, IP)).resolves.toMatchObject({ isLast: true });
    });

    it('refuses a try while the pair is locked, until the stored end', async () => {
      counted(5, LOCK_END);

      await expect(service.begin(HASH, IP)).resolves.toEqual({
        lockedUntil: LOCK_END,
        isLast: false,
        isOverLimit: false,
      });
    });

    it('marks a try counted past the limit while no lock is stored, so that it locks the pair', async () => {
      counted(6);

      await expect(service.begin(HASH, IP)).resolves.toEqual({
        lockedUntil: null,
        isLast: false,
        isOverLimit: true,
      });
    });
  });

  describe('lock', () => {
    it('names as starter the one caller whose statement set the lock', async () => {
      tx.loginFailureCounter.updateMany.mockResolvedValue({ count: 1 });

      await expect(service.lock(txClient, HASH, IP)).resolves.toEqual({
        lockedUntil: LOCK_END,
        isStarter: true,
      });
      expect(tx.loginFailureCounter.updateMany).toHaveBeenCalledWith({
        where: { emailHash: HASH, ip: IP, lockedUntil: null, attempts: { gte: 5 } },
        data: { lockedUntil: LOCK_END },
      });
    });

    it('answers the end another try stored when the pair was already locked', async () => {
      const stored = new Date('2026-06-01T09:19:58.000Z');
      tx.loginFailureCounter.updateMany.mockResolvedValue({ count: 0 });
      tx.loginFailureCounter.findUnique.mockResolvedValue({ lockedUntil: stored });

      await expect(service.lock(txClient, HASH, IP)).resolves.toEqual({
        lockedUntil: stored,
        isStarter: false,
      });
    });

    it('answers null when the pair is not at the limit any more', async () => {
      tx.loginFailureCounter.updateMany.mockResolvedValue({ count: 0 });
      tx.loginFailureCounter.findUnique.mockResolvedValue(null);

      await expect(service.lock(txClient, HASH, IP)).resolves.toBeNull();
    });
  });

  it('tells, for each running lock, how many wrong passwords started it (QT-05, v2.39)', async () => {
    prisma.loginFailureCounter.findMany.mockResolvedValue([
      { ip: IP, lockedUntil: LOCK_END, attempts: 3 },
    ]);

    await expect(service.findLocks('qc@mindra.vn')).resolves.toEqual([
      {
        ip: IP,
        lockedUntil: LOCK_END,
        lockedAt: new Date(LOCK_END.getTime() - 15 * 60_000),
        failedAttempts: 3,
      },
    ]);
  });

  it('never says more wrong passwords than the limit, though tries sent together count past it', async () => {
    prisma.loginFailureCounter.findMany.mockResolvedValue([
      { ip: IP, lockedUntil: LOCK_END, attempts: 6 },
    ]);

    const [lock] = await service.findLocks('qc@mindra.vn');

    expect(lock?.failedAttempts).toBe(5);
  });

  it('gives a try back only while the pair is not locked', async () => {
    await service.giveBack(HASH, IP);

    expect(prisma.loginFailureCounter.updateMany).toHaveBeenCalledWith({
      where: { emailHash: HASH, ip: IP, lockedUntil: null, attempts: { gt: 0 } },
      data: { attempts: { decrement: 1 } },
    });
  });

  it.each([
    [LoginResult.FAILED, LoginFailureReason.WRONG_PASSWORD],
    [LoginResult.SUCCESS, null],
  ])('records an attempt as %s when the reason is %s', async (result, failureReason) => {
    const attempt = {
      emailInput: 'qc@mindra.vn',
      userId: 'user-1',
      ip: IP,
      method: ELoginMethod.Password,
      failureReason,
    };

    await service.record(attempt);

    expect(prisma.loginAttempt.create).toHaveBeenCalledWith({ data: { ...attempt, result } });
  });
});
