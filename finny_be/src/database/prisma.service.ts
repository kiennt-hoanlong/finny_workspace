import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { isSerializationFailure } from './prisma-errors';
import { pauseBeforeRetry } from './retry';

const MAX_ATTEMPTS = 5;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /**
   * Runs `work` in one SERIALIZABLE transaction. Use it when a write depends on rows read just
   * before it ("is another administrator left?"): the database then guarantees the outcome is one
   * that running the concurrent transactions one after another would also give.
   *
   * When two of them collide, Postgres aborts one and it is run again here, with a growing random
   * delay. So `work` may run several times: it must use only `tx`, and do nothing that cannot be
   * undone by a rollback (no mail, no Redis, no slow hashing). An exception thrown by `work` rolls
   * the transaction back and is passed on without a retry. `timeoutMs` is for one attempt, when the
   * 5 seconds of Prisma are too short.
   */
  async serializable<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
    { timeoutMs }: { timeoutMs?: number } = {},
  ): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.$transaction(work, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          ...(timeoutMs !== undefined && { timeout: timeoutMs }),
        });
      } catch (error) {
        if (!isSerializationFailure(error) || attempt === MAX_ATTEMPTS) {
          throw error;
        }
        await pauseBeforeRetry(attempt);
      }
    }
  }
}
