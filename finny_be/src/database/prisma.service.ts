import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { isSerializationFailure } from './prisma-errors';

const MAX_ATTEMPTS = 5;
const FIRST_RETRY_DELAY_MS = 10;

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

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
   * the transaction back and is passed on without a retry.
   */
  async serializable<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.$transaction(work, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error) {
        if (!isSerializationFailure(error) || attempt === MAX_ATTEMPTS) {
          throw error;
        }
        // Doubles each time, and the random factor keeps the colliding requests from retrying together.
        await pause(FIRST_RETRY_DELAY_MS * 2 ** (attempt - 1) * (0.5 + Math.random()));
      }
    }
  }
}
