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
import { lockRow, writeBehindRowLock } from '../src/database/row-lock';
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
    writeBehindRowLock(app.prisma, async (tx) => {
      await lockRow(tx, 'accounts', accountId);
      if ((await usage.findAccountRemainders(app.prisma, accountId)).length > 0) {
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
    const stopping = writeBehindRowLock(app.prisma, async (tx) => {
      await lockRow(tx, 'accounts', expense.id);
      locked.open();
      await goOn.opened;
      expect(await usage.findAccountRemainders(app.prisma, expense.id)).toEqual([]);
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

    /** `count` writes, each on a row of its own, that ask the books once all of them hold it. */
    const askTogether = async (count: number) => {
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
      const allHold = createGate();
      let holding = 0;
      const results = await Promise.allSettled(
        accounts.map(({ id }) =>
          writeBehindRowLock(small, async (tx) => {
            await lockRow(tx, 'accounts', id);
            holding += 1;
            if (holding === count) {
              allHold.open();
            }
            await allHold.opened;
            await usage.findAccountRemainders(small, id);
            await tx.account.update({ where: { id }, data: { status: 'INACTIVE' } });
          }),
        ),
      );
      const stopped = await app.prisma.account.count({
        where: { id: { in: accounts.map(({ id }) => id) }, status: 'INACTIVE' },
      });
      return { results, stopped };
    };

    it('all go through while the pool has one connection to spare', async () => {
      const { results, stopped } = await askTogether(POOL_SIZE - 1);

      expect(results.map(({ status }) => status)).toEqual(['fulfilled', 'fulfilled']);
      expect(stopped).toBe(POOL_SIZE - 1);
    });

    it('answer LEDGER_BUSY and save nothing when they hold the whole pool', async () => {
      const { results, stopped } = await askTogether(POOL_SIZE);

      const refusals = results.flatMap((result) =>
        result.status === 'rejected' ? [result.reason as unknown] : [],
      );
      expect(refusals.length).toBeGreaterThan(0);
      for (const refusal of refusals) {
        expect(refusal).toMatchObject({ status: 409, code: EApiErrorCode.LedgerBusy });
      }
      expect(stopped).toBe(POOL_SIZE - refusals.length);
      // The pool is whole again.
      expect(await small.account.count()).toBeGreaterThan(0);
    });
  });
});
