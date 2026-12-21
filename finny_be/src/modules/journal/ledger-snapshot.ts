import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

/** The lines of a company over all its years, read once a night. */
const SNAPSHOT_TIMEOUT_MS = 10 * 60_000;
/** For a free connection. Nobody waits for the night, so it can wait longer than a request. */
const CONNECTION_WAIT_MS = 30_000;

/**
 * Reads the books of a company as they were at one moment (D-18): read-only and REPEATABLE READ, so
 * that an entry posted half-way through is seen whole or not at all. It holds no lock and nobody
 * waits for it: what it finds is checked again with the books held before anything is made of it.
 */
export const readLedgerSnapshot = <TResult>(
  prisma: PrismaService,
  read: (tx: Prisma.TransactionClient) => Promise<TResult>,
): Promise<TResult> =>
  prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      return read(tx);
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: SNAPSHOT_TIMEOUT_MS,
      maxWait: CONNECTION_WAIT_MS,
    },
  );
