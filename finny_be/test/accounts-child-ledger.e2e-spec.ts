import { randomUUID } from 'node:crypto';
import {
  EAccountScope,
  EAccountType,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EBalanceNature,
  EJournalIssueCode,
  EPermissionAction,
  IJournalEntry,
} from '@finny/shared';
import { Account, CompanyRole, Prisma } from '@prisma/client';
import { allow, createCompany } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  dropJournalCatalogues,
  entryOf,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  lineOf,
  openJournalBooks,
  registerClerk,
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { runInOrder } from './support/overlap';
import { fieldsRejectedSchema, mentionsSchema } from './support/schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { Shared, Company } = EAccountScope;

/** US-12, FIN-02 UC 4.2 4d, 4d1 (QT-09): a child under an account the books or a source use. */
describe('A child account under an account in use (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let api: ReturnType<typeof journalApi>;
  /** 6427. */
  let expense: Account;
  /** 112, which the fund source Vietcombank rests on. */
  let bank: Account;

  const add = (parent: Account, code: string, over: object = {}): Promise<IReply> =>
    app.api.post('/accounts', {
      token: clerk.token,
      companyId: clerk.companyId,
      body: {
        scope: Shared,
        parentId: parent.id,
        code,
        name: `Tài khoản ${code}`,
        type: EAccountType.Expense,
        balanceNature: EBalanceNature.Debit,
        acknowledgeMissingRegulation: true,
        ...over,
      },
    });
  const agreed = { acknowledgeParentEntries: true };

  const onExpense = (account = expense) =>
    entryOf(books, [
      lineOf(account, { debit: 4_000_000 }),
      lineOf(
        books.accounts.payable,
        { credit: 4_000_000 },
        { partnerId: books.partners.songHong.id },
      ),
    ]);
  const saveEntry = async (post: boolean): Promise<IJournalEntry> => {
    const reply = await api.create({ ...onExpense(), post });
    expect(reply.status).toBe(201);
    const { entry, postResult } = savedJournalEntrySchema.parse(reply.data);
    if (post) {
      expect(postResult).toMatchObject({ posted: true, issues: [] });
    }
    return entry;
  };

  const childrenOf = (parent: Account) =>
    app.prisma.account.count({ where: { parentId: parent.id } });
  const addedLines = () =>
    app.prisma.auditLog.count({
      where: { action: EAuditAction.Create, objectType: EAuditObjectType.Account },
    });
  const expectRefused = async (
    reply: IReply,
    parent: Account,
    code: EApiErrorCode,
    mentions: string[],
  ): Promise<void> => {
    expect(reply.status).toBe(409);
    expect(mentionsSchema.parse(reply.body)).toMatchObject({ code, mentions });
    expect(await childrenOf(parent)).toBe(0);
    expect(await addedLines()).toBe(0);
  };
  const expectAsked = (reply: IReply, child: string): Promise<void> =>
    expectRefused(reply, expense, EApiErrorCode.AccountParentHasEntries, ['6427', child]);

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]);
    await allow(
      app,
      CompanyRole.CHIEF_ACCOUNTANT,
      [View, Create, Update, Delete].map((action) => [EAuditModule.Fin02, action]),
    );
    api = journalApi(app.api, clerk);
    ({ expense, bank } = books.accounts);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('4d: the parent has entries', () => {
    it.each([
      ['H01, R01 posted', true],
      ['E02 a draft', false],
    ])(
      '%s: asked first, saved once agreed, then the parent takes no entry',
      async (_case, post) => {
        await saveEntry(post);
        await expectAsked(await add(expense, '64271'), '64271');

        const saved = await add(expense, '64271', agreed);

        expect(saved.status).toBe(201);
        expect(await addedLines()).toBe(1);
        const child = await app.prisma.account.findFirstOrThrow({ where: { code: '64271' } });
        // H02, QT-07 a.
        const onParent = await api.validate(onExpense());
        expect(JSON.stringify(onParent.data)).toContain(EJournalIssueCode.LineAccountNotPostable);
        const onChild = await api.create({ ...onExpense(child), post: true });
        expect(savedJournalEntrySchema.parse(onChild.data).postResult).toMatchObject({
          posted: true,
        });
      },
    );

    it('E03, H03 asks nothing for a cancelled entry, nor for none', async () => {
      const { id } = await saveEntry(true);
      const { version } = await app.prisma.journalEntry.findUniqueOrThrow({ where: { id } });
      const cancelled = await app.api.post(`/journal-entries/${id}/cancel`, {
        token: clerk.token,
        companyId: clerk.companyId,
        body: { version, reason: 'Lập nhầm' },
      });
      expect(cancelled.status).toBe(200);

      expect((await add(expense, '64271')).status).toBe(201);
    });

    it('E07 takes the answer when there was nothing to ask', async () => {
      expect((await add(expense, '64271', agreed)).status).toBe(201);
    });

    it('H04 is asked before the regulation (4e)', async () => {
      await saveEntry(true);
      const without = { acknowledgeMissingRegulation: undefined };

      await expectAsked(await add(expense, '64272', without), '64272');
      const second = await add(expense, '64272', { ...without, ...agreed });

      expect(second.code).toBe(EApiErrorCode.AccountRegulationMissing);
      expect((await add(expense, '64272', agreed)).status).toBe(201);
    });

    it('E04, E05 looks at the entries of the company for its own child, of all for a shared one', async () => {
      await saveEntry(true);
      const other = await createCompany(app);
      const elsewhere = await registerClerk(app, other, CompanyRole.CHIEF_ACCOUNTANT, [View]);
      const here = clerk;
      clerk = elsewhere;
      const own = await add(expense, '64279', { scope: Company });
      const shared = await add(expense, '64271');
      clerk = here;

      expect(own.status).toBe(201);
      expect(shared.code).toBe(EApiErrorCode.AccountParentHasEntries);
      expect((await add(expense, '64272', { scope: Company })).code).toBe(
        EApiErrorCode.AccountParentHasEntries,
      );
    });

    /** The contributed capital, credited by a posted entry. */
    const openCapital = async (code: string, parentId?: string) => {
      const capital = await app.prisma.account.create({
        data: {
          code,
          name: `Vốn ${code}`,
          level: parentId ? 2 : 1,
          type: 'EQUITY',
          balanceNature: 'CREDIT',
          parentId,
        },
      });
      const entry = () =>
        entryOf(books, [
          lineOf(expense, { debit: 4_000_000 }),
          lineOf(capital, { credit: 4_000_000 }),
        ]);
      const reply = await api.create({ ...entry(), post: true });
      expect(savedJournalEntrySchema.parse(reply.data).postResult).toMatchObject({ posted: true });
      return { capital, entry };
    };

    it('E104 asks nothing under 4111, which still takes entries (issue #107)', async () => {
      const { capital, entry } = await openCapital('4111');

      const unruled = await add(capital, '41113', { acknowledgeMissingRegulation: undefined });
      expect(unruled.code).toBe(EApiErrorCode.AccountRegulationMissing);
      expect((await add(capital, '41113')).status).toBe(201);

      const again = await api.create({ ...entry(), post: true });
      expect(savedJournalEntrySchema.parse(again.data).postResult).toMatchObject({
        posted: true,
        issues: [],
      });
    });

    it('E105 still asks under a child of 4111', async () => {
      const { id } = await app.prisma.account.create({
        data: { code: '4111', name: 'Vốn góp', level: 1, type: 'EQUITY', balanceNature: 'CREDIT' },
      });
      const { capital } = await openCapital('41111', id);

      await expectRefused(
        await add(capital, '411111'),
        capital,
        EApiErrorCode.AccountParentHasEntries,
        ['41111', '411111'],
      );
    });

    const holdLog = (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`;

    it('E06 sees the entry a posting under way leaves', async () => {
      const [posted, added] = await runInOrder(
        app,
        holdLog,
        () => api.create({ ...onExpense(), post: true }),
        () => add(expense, '64271'),
      );

      expect(savedJournalEntrySchema.parse(posted.data).postResult).toMatchObject({ posted: true });
      await expectAsked(added, '64271');
    });

    it('E06 lets no entry in on a parent that got its child first', async () => {
      const [added, posted] = await runInOrder(
        app,
        holdLog,
        () => add(expense, '64271'),
        () => api.create({ ...onExpense(), post: true }),
      );

      expect(added.status).toBe(201);
      expect(posted.status).not.toBe(201);
      expect(await app.prisma.journalEntry.count({ where: { status: 'POSTED' } })).toBe(0);
    });
  });

  describe('4d1: the parent has cash sources', () => {
    const { AccountParentUsedByCashSource } = EApiErrorCode;
    const setSource = (data: Prisma.CashSourceUncheckedUpdateInput) =>
      app.prisma.cashSource.update({ where: { id: books.vietcombankId }, data });
    const askAgain = () =>
      app.prisma.approvalRequest.create({
        data: {
          kind: 'CASH_SOURCE_REACTIVATE',
          companyId: books.company.id,
          targetType: 'CASH_SOURCE',
          targetKey: books.vietcombankId,
          summary: 'VCB',
          changes: [],
          reason: 'Dùng lại',
          requesterId: clerk.userId,
        },
      });

    it('H05, E08, R02 refuses, agreed or not, and before 4d', async () => {
      const party = { partnerId: books.partners.songHong.id };
      await api.create({
        ...entryOf(books, [
          lineOf(bank, { debit: 1_000_000 }, { fundSourceId: books.vietcombankId }),
          lineOf(books.accounts.payable, { credit: 1_000_000 }, party),
        ]),
        post: true,
      });

      for (const over of [{}, agreed]) {
        await expectRefused(await add(bank, '11211', over), bank, AccountParentUsedByCashSource, [
          '112',
          'VCB',
        ]);
      }
    });

    it('E09, E10 counts one waiting for the CEO, not one out of use', async () => {
      await setSource({ status: 'PENDING' });
      const waitingToBeAdded = await add(bank, '1121');
      await setSource({ status: 'INACTIVE' });
      const request = await askAgain();
      const waitingToBeUsed = await add(bank, '1121');
      await app.prisma.approvalRequest.delete({ where: { id: request.id } });

      expect([waitingToBeAdded.code, waitingToBeUsed.code]).toEqual([
        AccountParentUsedByCashSource,
        AccountParentUsedByCashSource,
      ]);
      expect((await add(bank, '1121')).status).toBe(201);
    });

    it('E11, E12 only counts the sources of a company the user does not view', async () => {
      const other = await createCompany(app);
      await setSource({ companyId: other.id });
      const source = await app.prisma.cashSource.findUniqueOrThrow({
        where: { id: books.vietcombankId },
      });
      await app.prisma.cashSource.create({
        data: { ...source, id: randomUUID(), code: 'TCB', accountNumber: '0011009999999' },
      });

      await expectRefused(await add(bank, '1121'), bank, AccountParentUsedByCashSource, [
        '112',
        '2',
      ]);
      expect((await add(bank, '1129', { scope: Company })).status).toBe(201);
    });

    it('H06 saves once the source is gone', async () => {
      await app.prisma.cashSource.delete({ where: { id: books.vietcombankId } });

      expect((await add(bank, '1121')).status).toBe(201);
    });

    it('E13 a source and a child sent together: only one is saved', async () => {
      await app.prisma.cashSource.delete({ where: { id: books.vietcombankId } });
      // The chief accountant may keep the cash, and somebody decides on the new source.
      await app.prisma.company.update({
        where: { id: books.company.id },
        data: { allowDualRoles: true },
      });
      await registerClerk(app, books.company, CompanyRole.CEO, [View]);
      const draft = {
        code: 'VCB2',
        name: 'Vietcombank 2',
        kind: 'BANK',
        bankId: catalogues.bankId,
        walletProvider: null,
        accountNumber: '0011005555555',
        branch: null,
        currencyCode: 'VND',
        accountId: bank.id,
        custodianUserId: clerk.userId,
        minBalance: null,
        maxCashBalance: null,
        confirmationFileId: null,
        reason: 'Mở tài khoản mới',
      };

      const replies = await Promise.all([
        app.api.post('/cash-sources', {
          token: clerk.token,
          companyId: clerk.companyId,
          body: draft,
        }),
        add(bank, '1121'),
      ]);

      const [source, child] = replies;
      if (child?.status === 201) {
        expect(fieldsRejectedSchema.parse(source?.body).fieldErrors).toEqual([
          { field: 'accountId', code: EApiErrorCode.CashSourceAccountUnusable, mentions: ['112'] },
        ]);
      } else {
        expect(source?.status).toBe(201);
        expect(child?.code).toBe(AccountParentUsedByCashSource);
      }
      const both = (await childrenOf(bank)) + (await app.prisma.cashSource.count());
      expect(both).toBe(1);
    });
  });
});
