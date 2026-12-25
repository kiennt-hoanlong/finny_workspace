import {
  EAccountPostingBlock,
  EApiErrorCode,
  EJournalIssueCode,
  EPermissionAction,
  IJournalEntry,
  IJournalEntryLineInput,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { PrismaService } from '../src/database/prisma.service';
import { lockRow, TReadBooks, writeBehindRowLock } from '../src/database/row-lock';
import { CatalogueUsageService } from '../src/modules/journal/catalogue-usage.service';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  openJournalBooks,
  paymentLines,
  registerClerk,
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { holdRows, runInOrder, waitForBlocked } from './support/overlap';
import { createGate } from './support/reconciliation';

const { View, Create, Update, Delete, Post } = EPermissionAction;
/** Enough rounds, from a head start of either side, for both outcomes to be met. */
const RACE_ROUNDS = 12;

/**
 * US-12: FIN-02 asks the books about a row, then changes it. A posting holds the rows its lines
 * name FOR SHARE, so the write of FIN-02 holds its row FOR UPDATE and asks outside its snapshot.
 */
describe('A write of FIN-02 behind the lock of a row the books use (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let api: ReturnType<typeof journalApi>;
  let usage: CatalogueUsageService;

  const saveDraft = async (lines: IJournalEntryLineInput[]): Promise<IJournalEntry> => {
    const reply = await api.create(entryOf(books, lines));
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  /** Every posting ends by writing the log: held here, it has done all the rest and not committed. */
  const holdPostings = (tx: Prisma.TransactionClient) =>
    tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`;

  /** What "Ngừng dùng" will do (UC 4.2, 1a): refused while something is left on the account. */
  const stopAccount = (accountId: string): Promise<'STOPPED' | 'HAS_BALANCE'> =>
    writeBehindRowLock(app.prisma, async (tx, readBooks) => {
      await lockRow(tx, 'accounts', accountId);
      const left = await readBooks((books) => usage.findAccountRemainders(books, accountId));
      if (left.length > 0) {
        return 'HAS_BALANCE';
      }
      await tx.account.update({ where: { id: accountId }, data: { status: 'INACTIVE' } });
      return 'STOPPED';
    });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
    usage = app.get(CatalogueUsageService);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    const clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
    ]);
    api = journalApi(app.api, clerk);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('misses the posting it waited for through its own snapshot, and sees it outside', async () => {
    const { expense } = books.accounts;
    const draft = await saveDraft(consultingLines(books));

    const [posted, seen] = await runInOrder(
      app,
      holdPostings,
      () => api.post(draft.id, draft.version),
      () =>
        app.prisma.serializable(async (tx) => {
          await lockRow(tx, 'accounts', expense.id);
          return {
            inside: await usage.findAccountRemainders(tx, expense.id),
            outside: await usage.findAccountRemainders(app.prisma, expense.id),
          };
        }),
    );

    expect(posted.status).toBe(200);
    expect(seen.inside).toEqual([]);
    expect(seen.outside).toEqual([expect.objectContaining({ balance: 30_000_000 })]);
  });

  it('does the same for a fund source', async () => {
    const draft = await saveDraft(paymentLines(books));
    const id = books.vietcombankId;

    const [posted, seen] = await runInOrder(
      app,
      holdPostings,
      () => api.post(draft.id, draft.version),
      () =>
        app.prisma.serializable(async (tx) => {
          await lockRow(tx, 'cash_sources', id);
          return {
            inside: (await usage.readFundSourceBalances(tx, [id])).get(id),
            outside: (await usage.readFundSourceBalances(app.prisma, [id])).get(id),
          };
        }),
    );

    expect(posted.status).toBe(200);
    expect(seen.inside).toEqual({ balance: 0, foreignBalance: 0 });
    expect(seen.outside).toEqual({ balance: -20_000_000, foreignBalance: 0 });
  });

  it('keeps a posting that comes later waiting, then refused by what was changed', async () => {
    const { expense } = books.accounts;
    const draft = await saveDraft(consultingLines(books));
    const locked = createGate();
    const goOn = createGate();
    const stopping = writeBehindRowLock(app.prisma, async (tx, readBooks) => {
      await lockRow(tx, 'accounts', expense.id);
      locked.open();
      await goOn.opened;
      expect(await readBooks((books) => usage.findAccountRemainders(books, expense.id))).toEqual(
        [],
      );
      await tx.account.update({ where: { id: expense.id }, data: { status: 'INACTIVE' } });
    });
    await locked.opened;
    const posting = api.post(draft.id, draft.version);
    await waitForBlocked(app, 1);
    goOn.open();
    await stopping;

    const refused = await posting;

    expect(refused.body).toMatchObject({
      code: EApiErrorCode.JournalEntryPostBlocked,
      details: [
        {
          code: EJournalIssueCode.LineAccountNotPostable,
          params: { reason: EAccountPostingBlock.Inactive },
        },
      ],
    });
    expect(await usage.findAccountRemainders(app.prisma, expense.id)).toEqual([]);
  });

  it('E26 never leaves an account out of use with a balance, whoever comes first', async () => {
    const { expense } = books.accounts;
    const outcomes = new Set<string>();
    for (let round = 0; round < RACE_ROUNDS; round += 1) {
      await app.prisma.account.update({ where: { id: expense.id }, data: { status: 'ACTIVE' } });
      await app.prisma.accountBalance.deleteMany();
      const draft = await saveDraft(consultingLines(books));
      const pause = () =>
        new Promise((resolve) => {
          setTimeout(resolve, round * 6);
        });

      const [posted, stopped] = await Promise.all([
        api.post(draft.id, draft.version),
        pause().then(() => stopAccount(expense.id)),
      ]);

      const { status } = await app.prisma.account.findUniqueOrThrow({ where: { id: expense.id } });
      const left = await usage.findAccountRemainders(app.prisma, expense.id);
      expect([posted.status === 200, stopped, status, left.length > 0]).toEqual(
        stopped === 'STOPPED'
          ? [false, 'STOPPED', 'INACTIVE', false]
          : [true, 'HAS_BALANCE', 'ACTIVE', true],
      );
      outcomes.add(stopped);
    }
    expect([...outcomes].sort()).toEqual(['HAS_BALANCE', 'STOPPED']);
  });

  it('R08 answers LEDGER_BUSY when the row stays held, and goes through afterwards', async () => {
    const { expense } = books.accounts;
    const letGo = await holdRows(
      app,
      (tx) => tx.$queryRaw`SELECT "id" FROM "accounts" WHERE "id" = ${expense.id} FOR SHARE`,
    );

    await expect(stopAccount(expense.id)).rejects.toMatchObject({
      status: 409,
      code: EApiErrorCode.LedgerBusy,
    });
    expect(await app.prisma.account.findUniqueOrThrow({ where: { id: expense.id } })).toMatchObject(
      { status: 'ACTIVE' },
    );

    await letGo();
    expect(await stopAccount(expense.id)).toBe('STOPPED');
  });

  describe('two connections a write', () => {
    const POOL_SIZE = 3;
    let small: PrismaService;

    beforeEach(() => {
      const url = new URL(process.env.DATABASE_URL ?? '');
      url.searchParams.set('connection_limit', String(POOL_SIZE));
      small = new PrismaService({ datasourceUrl: url.toString() });
    });

    afterEach(() => small.$disconnect());

    const addAccounts = async (count: number): Promise<string[]> => {
      const accounts = await Promise.all(
        Array.from({ length: count }, (_, index) =>
          app.prisma.account.create({
            data: {
              code: `99${index}`,
              name: `Tài khoản 99${index}`,
              level: 1,
              type: 'ASSET',
              balanceNature: 'DEBIT',
            },
          }),
        ),
      );
      return accounts.map(({ id }) => id);
    };

    const stop = (id: string, askTheBooks: (readBooks: TReadBooks) => Promise<unknown>) =>
      writeBehindRowLock(small, async (tx, readBooks) => {
        await lockRow(tx, 'accounts', id);
        await askTheBooks(readBooks);
        await tx.account.update({ where: { id }, data: { status: 'INACTIVE' } });
      });

    /** A read of the books that takes so long, on a connection of the small pool. */
    const readFor = (seconds: number) => (readBooks: TReadBooks) =>
      readBooks(
        (books) => books.$queryRaw`SELECT 1 AS "done" FROM pg_sleep(${seconds}::double precision)`,
      );

    const countStopped = (ids: string[]) =>
      app.prisma.account.count({ where: { id: { in: ids }, status: 'INACTIVE' } });

    /** The slow reads the database still works on. */
    const countReading = async (): Promise<number> => {
      const [row] = await app.prisma.$queryRaw<{ reading: number }[]>`
        SELECT count(*)::integer AS "reading" FROM pg_stat_activity
        WHERE "datname" = current_database() AND "state" = 'active'
          AND "query" LIKE '%pg_sleep%' AND "pid" <> pg_backend_pid()`;
      return row?.reading ?? 0;
    };

    const pause = (ms: number) =>
      new Promise((resolve) => {
        setTimeout(resolve, ms);
      });

    const timed = async (work: () => Promise<unknown>): Promise<number> => {
      const startedAt = Date.now();
      await work();
      return Date.now() - startedAt;
    };

    const expectBusy = (write: Promise<unknown>) =>
      expect(write).rejects.toMatchObject({ status: 409, code: EApiErrorCode.LedgerBusy });

    it('all go through, one after another, when more are asked at once than the pool holds', async () => {
      const ids = await addAccounts(POOL_SIZE * 2);
      let running = 0;
      let most = 0;

      const results = await Promise.allSettled(
        ids.map((id) =>
          stop(id, async (readBooks) => {
            running += 1;
            most = Math.max(most, running);
            await readFor(0.05)(readBooks);
            running -= 1;
          }),
        ),
      );

      expect(results.map(({ status }) => status)).toEqual(ids.map(() => 'fulfilled'));
      expect(most).toBe(1);
      expect(await countStopped(ids)).toBe(ids.length);
    });

    it('leave a connection for an ordinary read, also when they want one row', async () => {
      const [id = ''] = await addAccounts(1);
      const presses = Array.from({ length: POOL_SIZE + 2 }, () => stop(id, readFor(0.4)));

      const waits = await Promise.all(
        Array.from({ length: 5 }, async (_, index) => {
          await pause(100 + index * 300);
          return timed(() => small.account.count());
        }),
      );

      expect(Math.max(...waits)).toBeLessThan(300);
      const results = await Promise.allSettled(presses);
      expect(results.map(({ status }) => status)).toEqual(presses.map(() => 'fulfilled'));
    });

    it('answer LEDGER_BUSY and save nothing after waiting too long for a turn', async () => {
      const ids = await addAccounts(2);
      const [slowId = '', lateId = ''] = ids;
      const slow = stop(slowId, readFor(5));

      await expectBusy(stop(lateId, readFor(0)));

      await slow;
      expect(await countStopped(ids)).toBe(1);
      await stop(lateId, readFor(0));
      expect(await countStopped(ids)).toBe(2);
    });

    it('answer LEDGER_BUSY before the frontend server gives up, however slow the books are', async () => {
      const ids = await addAccounts(2);
      const [slowId = '', heldId = ''] = ids;
      const letGo = await holdRows(
        app,
        (tx) => tx.$queryRaw`SELECT "id" FROM "accounts" WHERE "id" = ${heldId} FOR SHARE`,
      );

      const waits = await Promise.all([
        timed(() => expectBusy(stop(slowId, readFor(14)))),
        timed(() => expectBusy(stop(heldId, readFor(0)))),
        timed(() => expectBusy(stop(heldId, readFor(0)))),
      ]);

      await letGo();
      expect(Math.max(...waits)).toBeLessThan(13_500);
      expect(await countStopped(ids)).toBe(0);
      await stop(heldId, readFor(0));
    });

    it('cannot write through the read of the books', async () => {
      const [id = ''] = await addAccounts(1);

      await expect(
        stop(id, (readBooks) =>
          readBooks((books) => books.account.update({ where: { id }, data: { name: 'X' } })),
        ),
      ).rejects.toThrow(/read-only transaction/);

      expect(await countStopped([id])).toBe(0);
    });

    it('give their second connection back too, once the time is up', async () => {
      const [id = ''] = await addAccounts(1);

      await expectBusy(stop(id, readFor(14)));
      await pause(300);

      expect(await countReading()).toBe(0);
    });

    it('stop on time when the lock is waited for until the last moment', async () => {
      const [heldId = '', lateId = ''] = await addAccounts(2);
      const letGo = await holdRows(
        app,
        (tx) => tx.$queryRaw`SELECT "id" FROM "accounts" WHERE "id" = ${heldId} FOR SHARE`,
      );

      // Its lock is asked for after 6 of the 8 seconds, and is waited for 5 more.
      const waited = await timed(() =>
        expectBusy(
          writeBehindRowLock(small, async (tx, readBooks) => {
            await readFor(6)(readBooks);
            await lockRow(tx, 'accounts', heldId);
          }),
        ),
      );

      await letGo();
      expect(waited).toBeLessThan(13_500);
      await stop(lateId, readFor(0));
    });
  });
});
