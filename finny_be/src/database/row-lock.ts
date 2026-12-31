import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TurnQueue, TurnTimeoutError } from '../common/concurrency/turn-queue';
import { AppException } from '../common/exceptions/app.exception';
import {
  isLockTimeout,
  isPoolTimeout,
  isStatementTimeout,
  isTransactionTimeout,
} from './prisma-errors';
import { PrismaService } from './prisma.service';

/** How long the lock is waited for: a posting under way holds the rows its lines name. */
const LOCK_TIMEOUT_MS = 5_000;
/** How long a write waits for the ones before it in this process. */
const TURN_TIMEOUT_MS = 3_000;
/**
 * From the call to the last moment `work` may still save: its turn, a connection, the lock, the work
 * and every attempt. A statement of `tx` under way then ends within the 5 seconds of its own wait
 * for a lock, so the answer comes in 13 seconds at most, before the frontend server gives up
 * (`BACKEND_TIMEOUT_MS`, 15 seconds).
 */
const TOTAL_TIMEOUT_MS = 8_000;

/** The same, for a transaction another service opened, which Prisma ends after 5 seconds. */
const JOINED_LOCK_TIMEOUT_MS = 2_000;
const JOINED_TIMEOUT_MS = 3_500;

const turns = new TurnQueue(TURN_TIMEOUT_MS);

class OutOfTimeError extends Error {}

/** Throws at `deadline`, which rolls back the transaction `work` runs in. */
const runUntil = async <T>(deadline: number, work: () => Promise<T>): Promise<T> => {
  const leftMs = deadline - Date.now();
  if (leftMs <= 0) {
    throw new OutOfTimeError();
  }
  let timer: NodeJS.Timeout | undefined;
  const outOfTime = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new OutOfTimeError()), leftMs);
  });
  try {
    return await Promise.race([work(), outOfTime]);
  } finally {
    clearTimeout(timer);
  }
};

/** The rows of FIN-02 a rule asks the books about before it changes them. */
const ROW_FOR_UPDATE = {
  accounts: (id: string) => Prisma.sql`SELECT "id" FROM "accounts" WHERE "id" = ${id} FOR UPDATE`,
  cash_sources: (id: string) =>
    Prisma.sql`SELECT "id" FROM "cash_sources" WHERE "id" = ${id} FOR UPDATE`,
  projects: (id: string) => Prisma.sql`SELECT "id" FROM "projects" WHERE "id" = ${id} FOR UPDATE`,
} as const;

export type TLockedTable = keyof typeof ROW_FOR_UPDATE;

/** Holds one row of a catalogue until the transaction ends. A row not there locks nothing. */
export const lockRow = async (
  tx: Prisma.TransactionClient,
  table: TLockedTable,
  id: string,
): Promise<void> => {
  await tx.$queryRaw(ROW_FOR_UPDATE[table](id));
};

const toBusyError = (error: unknown): unknown =>
  error instanceof TurnTimeoutError ||
  error instanceof OutOfTimeError ||
  isLockTimeout(error) ||
  isStatementTimeout(error) ||
  isTransactionTimeout(error) ||
  isPoolTimeout(error)
    ? new AppException(
        HttpStatus.CONFLICT,
        EApiErrorCode.LedgerBusy,
        'The books are using this row for too long; nothing was saved',
      )
    : error;

/** Reads the books as they are now, beside `tx`. It cannot write, and is stopped when time is up. */
export type TReadBooks = <T>(read: (books: Prisma.TransactionClient) => Promise<T>) => Promise<T>;

/**
 * A READ COMMITTED transaction of its own, read only: `statement_timeout` holds for it alone, and
 * the database stops the read at the deadline, so its connection comes back with the turn.
 */
const composeReadBooks =
  (prisma: PrismaService, deadline: number): TReadBooks =>
  (read) =>
    prisma.$transaction(
      async (books) => {
        const leftMs = Math.max(deadline - Date.now(), 1);
        await books.$executeRaw`
          SELECT set_config('transaction_read_only', 'on', true),
            set_config('statement_timeout', ${String(leftMs)}, true)`;
        return read(books);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: TOTAL_TIMEOUT_MS },
    );

/**
 * `prisma.serializable` for a rule that reads the books, then writes a row of FIN-02 (US-12): the
 * one exception to "only `tx` in the callback". `work` calls `lockRow` first, or locks rows of its
 * own, then asks `CatalogueUsageService` through `readBooks`, OUTSIDE `tx`: the snapshot of `tx` is
 * older than the wait for the lock, so what was posted meanwhile stays unseen in it. That read
 * cannot write, and is true until the end: whoever posts to the row waits for the lock, then reads the
 * row again. Everything else, every write above all, goes through `tx`.
 *
 * Each call holds two connections of the pool while it asks. A few at once would take the whole pool
 * and wait for one another while every other request stalls, so a process runs them one by one; who
 * waits for a turn holds no connection. So `work` never calls this again. Whatever is waited for too
 * long, a turn, a connection, the row or the books, answers `LEDGER_BUSY`; nothing is saved.
 */
export const writeBehindRowLock = async <T>(
  prisma: PrismaService,
  work: (tx: Prisma.TransactionClient, readBooks: TReadBooks) => Promise<T>,
): Promise<T> => {
  const deadline = Date.now() + TOTAL_TIMEOUT_MS;
  try {
    return await turns.run(() =>
      prisma.serializable(
        (tx) =>
          runUntil(deadline, async () => {
            // For every statement: a write waits for more than the row, for the log above all.
            await tx.$executeRaw`SELECT set_config('lock_timeout', ${String(LOCK_TIMEOUT_MS)}, true)`;
            return work(tx, composeReadBooks(prisma, deadline));
          }),
        { timeoutMs: TOTAL_TIMEOUT_MS },
      ),
    );
  } catch (error) {
    throw toBusyError(error);
  }
};

/** Waits for the row 2 seconds at most; the transaction keeps the wait it had for what follows. */
const lockRowBriefly = async (
  tx: Prisma.TransactionClient,
  table: TLockedTable,
  id: string,
): Promise<void> => {
  const [setting] = await tx.$queryRaw<{ before: string }[]>`
    SELECT current_setting('lock_timeout') AS "before"`;
  await tx.$executeRaw`
    SELECT set_config('lock_timeout', ${String(JOINED_LOCK_TIMEOUT_MS)}, true)`;
  await lockRow(tx, table, id);
  await tx.$executeRaw`SELECT set_config('lock_timeout', ${setting?.before ?? '0'}, true)`;
};

/**
 * `lockRow` inside a transaction another service opened, for a decision of the CEO that changes the
 * row after it wrote the log: a correction of the books holds the row, then waits for the log, so
 * the decision takes them in the same order. A row held for too long answers `LEDGER_BUSY`.
 */
export const lockRowForDecision = async (
  tx: Prisma.TransactionClient,
  table: TLockedTable,
  id: string,
): Promise<void> => {
  try {
    await lockRowBriefly(tx, table, id);
  } catch (error) {
    throw toBusyError(error);
  }
};

/**
 * What `writeBehindRowLock` asks, from inside a transaction another service opened with
 * `prisma.serializable`: a decision of the CEO checks again before it is applied. The row stays
 * held until that transaction ends. A turn is taken for the read alone, with one connection held already: decisions are few,
 * and whoever waits gives up before the transaction does (`LEDGER_BUSY`).
 */
export const readBehindRowLock = async <T>(
  prisma: PrismaService,
  tx: Prisma.TransactionClient,
  table: TLockedTable,
  id: string,
  read: (books: Prisma.TransactionClient) => Promise<T>,
): Promise<T> => {
  const deadline = Date.now() + JOINED_TIMEOUT_MS;
  try {
    await lockRowBriefly(tx, table, id);
    return await runUntil(deadline, () =>
      turns.run(() => composeReadBooks(prisma, deadline)(read)),
    );
  } catch (error) {
    throw toBusyError(error);
  }
};
