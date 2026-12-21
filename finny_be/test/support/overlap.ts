import { Prisma } from '@prisma/client';
import { ITestApp } from './app';
import { createGate, waitUntil } from './reconciliation';

/** Longer than any wait of a test, shorter than the time Jest gives it. */
const HOLD_TIMEOUT_MS = 20_000;

/**
 * Someone holding rows in a transaction of their own: what `take` locks or changes stays held until
 * the answer is called, then it is committed.
 */
export const holdRows = async (
  app: ITestApp,
  take: (tx: Prisma.TransactionClient) => Promise<unknown>,
): Promise<() => Promise<void>> => {
  const held = createGate();
  const release = createGate();
  const holding = app.prisma.$transaction(
    async (tx) => {
      await take(tx);
      held.open();
      await release.opened;
    },
    { timeout: HOLD_TIMEOUT_MS },
  );
  // A `take` that fails never opens the gate: its error is told instead of waiting for ever.
  await Promise.race([held.opened, holding]);
  return async () => {
    release.open();
    await holding;
  };
};

/** Waits until exactly `count` statements of this database wait for a row somebody else holds. */
export const waitForBlocked = (app: ITestApp, count: number): Promise<void> =>
  waitUntil(async () => {
    const [row] = await app.prisma.$queryRaw<{ waiting: number }[]>`
      SELECT count(*)::integer AS "waiting" FROM pg_stat_activity
      WHERE "datname" = current_database() AND "wait_event_type" = 'Lock'`;
    return row?.waiting === count;
  });

/**
 * Two writes that both want the rows `take` holds, in the order given: the second is sent once the
 * first waits, and the rows are let go once both do. Answers what each of them answered.
 */
export const runInOrder = async <TFirst, TSecond>(
  app: ITestApp,
  take: (tx: Prisma.TransactionClient) => Promise<unknown>,
  first: () => Promise<TFirst>,
  second: () => Promise<TSecond>,
): Promise<[TFirst, TSecond]> => {
  const letGo = await holdRows(app, take);
  const firstReply = first();
  await waitForBlocked(app, 1);
  const secondReply = second();
  await waitForBlocked(app, 2);
  await letGo();
  return Promise.all([firstReply, secondReply]);
};
