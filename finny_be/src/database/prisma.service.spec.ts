import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';

type TWork = (tx: Prisma.TransactionClient) => Promise<unknown>;
interface ITransactionOptions {
  isolationLevel?: Prisma.TransactionIsolationLevel;
}

const MAX_ATTEMPTS = 5;

const prismaError = (code: string): Prisma.PrismaClientKnownRequestError =>
  new Prisma.PrismaClientKnownRequestError('Raw database message', {
    code,
    clientVersion: Prisma.prismaVersion.client,
  });
/** What Prisma throws when Postgres aborts a transaction that collided with another one. */
const collision = (): Prisma.PrismaClientKnownRequestError => prismaError('P2034');

describe('PrismaService.serializable', () => {
  const transaction = jest.fn<Promise<unknown>, [TWork, ITransactionOptions?]>();
  // Built without the constructor of PrismaClient: no engine is loaded and nothing can connect.
  const service = Object.assign(Object.create(PrismaService.prototype) as PrismaService, {
    $transaction: transaction,
  });
  const tx = { marker: 'the transaction client' } as unknown as Prisma.TransactionClient;
  const work = jest.fn<Promise<unknown>, [Prisma.TransactionClient]>();

  /** The clock reading at the start of every attempt, in milliseconds since the call. */
  let attemptsAt: number[];
  let startedAt: number;

  /** Fails with each of `failures` in turn, then runs the work like a transaction that commits. */
  const failWith = (...failures: Error[]): void => {
    const pending = [...failures];
    transaction.mockImplementation((given) => {
      attemptsAt.push(Date.now() - startedAt);
      const failure = pending.shift();
      return failure ? Promise.reject(failure) : given(tx);
    });
  };
  /** Runs the call to its end; the pauses between attempts pass at once on the fake clock. */
  const settle = async <T>(call: Promise<T>): Promise<T> => {
    const [outcome] = await Promise.allSettled([call, jest.runAllTimersAsync()]);
    if (outcome.status === 'rejected') {
      throw outcome.reason;
    }
    return outcome.value;
  };
  const pauses = (): number[] =>
    attemptsAt.slice(1).map((at, index) => at - (attemptsAt[index] ?? 0));

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers();
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    attemptsAt = [];
    startedAt = Date.now();
    work.mockResolvedValue('the result');
    failWith();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('runs the work in one SERIALIZABLE transaction and returns what the work returns', async () => {
    await expect(settle(service.serializable(work))).resolves.toBe('the result');

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(transaction).toHaveBeenCalledWith(work, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(work).toHaveBeenCalledWith(tx);
  });

  it('gives each attempt the time asked for', async () => {
    failWith(collision());

    await settle(service.serializable(work, { timeoutMs: 15_000 }));

    for (const [, options] of transaction.mock.calls) {
      expect(options).toEqual({
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 15_000,
      });
    }
    expect(transaction).toHaveBeenCalledTimes(2);
  });

  it('runs the transaction again when the database aborted it for colliding with another one (P2034)', async () => {
    failWith(collision(), collision());

    await expect(settle(service.serializable(work))).resolves.toBe('the result');

    expect(transaction).toHaveBeenCalledTimes(3);
    // A retry at a weaker level would bring the lost update back.
    for (const [given, options] of transaction.mock.calls) {
      expect(given).toBe(work);
      expect(options).toEqual({ isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    }
  });

  it('still succeeds when only the last of its 5 attempts gets through', async () => {
    failWith(...Array.from({ length: MAX_ATTEMPTS - 1 }, collision));

    await expect(settle(service.serializable(work))).resolves.toBe('the result');

    expect(transaction).toHaveBeenCalledTimes(MAX_ATTEMPTS);
  });

  it('gives up after 5 attempts and passes on the failure of the last one', async () => {
    const failures = Array.from({ length: MAX_ATTEMPTS + 2 }, collision);
    failWith(...failures);

    await expect(settle(service.serializable(work))).rejects.toBe(failures[MAX_ATTEMPTS - 1]);

    expect(transaction).toHaveBeenCalledTimes(MAX_ATTEMPTS);
    expect(work).not.toHaveBeenCalled();
  });

  it.each([
    ['an exception of the work itself', new NotFoundException('User not found')],
    ['another database error', prismaError('P2002')],
    ['an unexpected failure', new Error('connection lost')],
  ])('passes on %s at once, without a second attempt', async (_case, failure) => {
    failWith(failure, collision());

    await expect(settle(service.serializable(work))).rejects.toBe(failure);

    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('does not retry an exception thrown inside the work, which rolls the transaction back', async () => {
    const refused = new NotFoundException('User not found');
    work.mockRejectedValue(refused);

    await expect(settle(service.serializable(work))).rejects.toBe(refused);

    expect(work).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the shortest', 0, [5, 10, 20, 40]],
    ['the middle', 0.5, [10, 20, 40, 80]],
  ])(
    'waits twice as long before each new attempt, by a random share: %s draw',
    async (_case, draw, expected) => {
      jest.spyOn(Math, 'random').mockReturnValue(draw);
      failWith(...Array.from({ length: MAX_ATTEMPTS }, collision));

      await settle(service.serializable(work)).catch(() => undefined);

      // Four pauses for five attempts: none before the first, none after the last.
      expect(pauses()).toEqual(expected);
    },
  );
});
