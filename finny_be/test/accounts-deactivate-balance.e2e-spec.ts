import {
  EAccountBalanceLeft,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EExchangeRateType,
  EPermissionAction,
  IAccountBalanceRefusal,
  IJournalEntryLineInput,
} from '@finny/shared';
import { Account, CompanyRole, Prisma } from '@prisma/client';
import { z } from 'zod';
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
import { mergeThroughSuggestion } from './support/merge';
import { holdRows, runInOrder } from './support/overlap';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { Total, Party, Currency, OtherCompany, HiddenCompany } = EAccountBalanceLeft;

const refusalSchema = z.object({ code: z.string(), details: z.array(z.looseObject({})) });

/** US-12, FIN-02 UC 4.2 nhánh 1a (QT-10): an account the books leave something on stays in use. */
describe('Putting an account with a balance out of use (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  /** 6427, 331 and 133. */
  let expense: Account;
  let payable: Account;
  let vat: Account;

  const deactivate = (account: Account, by = clerk): Promise<IReply> =>
    app.api.post(`/accounts/${account.id}/deactivate`, {
      token: by.token,
      companyId: by.companyId,
    });

  const post = async (lines: IJournalEntryLineInput[], over: object = {}): Promise<void> => {
    const reply = await journalApi(app.api, clerk).create({
      ...entryOf(books, lines, over),
      post: true,
    });
    expect(savedJournalEntrySchema.parse(reply.data).postResult).toMatchObject({
      posted: true,
      issues: [],
    });
  };
  const songHong = () => ({ partnerId: books.partners.songHong.id });
  const minhAn = () => ({ partnerId: books.partners.minhAn.id });
  const onExpense = (amount: number) => [
    lineOf(expense, { debit: amount }),
    lineOf(payable, { credit: amount }, songHong()),
  ];

  const statusOf = async (account: Account) =>
    (await app.prisma.account.findUniqueOrThrow({ where: { id: account.id } })).status;
  const expectKept = async (
    reply: IReply,
    account: Account,
    left: Omit<IAccountBalanceRefusal, 'accountId' | 'accountCode'>,
  ): Promise<void> => {
    expect(reply.status).toBe(409);
    expect(refusalSchema.parse(reply.body)).toEqual({
      code: EApiErrorCode.AccountHasBalance,
      details: [{ accountId: account.id, accountCode: account.code, ...left }],
    });
    expect(await statusOf(account)).toBe('ACTIVE');
    expect(
      await app.prisma.auditLog.count({
        where: { objectId: account.id, action: EAuditAction.Update },
      }),
    ).toBe(0);
  };

  /** What the clerk and the companies had moves to another company, whose clerk is the caller. */
  const clerkElsewhere = async (role: CompanyRole): Promise<IClerk> => {
    const other = await createCompany(app);
    await allow(app, role, [
      [EAuditModule.Fin02, View],
      [EAuditModule.Fin02, Delete],
    ]);
    return registerClerk(app, other, role, []);
  };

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
    await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
      [EAuditModule.Fin02, View],
      [EAuditModule.Fin02, Delete],
    ]);
    ({ expense, payable, vat } = books.accounts);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('H10, R07, E24 says what is left in all, before a child in use (1b)', async () => {
    await post(onExpense(12_500_000));
    await app.prisma.account.create({
      data: { code: '64271', name: 'Con', level: 2, parentId: expense.id, type: 'EXPENSE' },
    });

    await expectKept(await deactivate(expense), expense, {
      code: Total,
      companyName: books.company.name,
      left: { amount: 12_500_000, partyName: null, currency: null },
    });
  });

  it('E19 names a party left while the whole is nothing', async () => {
    await post([
      lineOf(payable, { debit: 5_000_000 }, minhAn()),
      lineOf(payable, { credit: 5_000_000 }, songHong()),
    ]);

    await expectKept(await deactivate(payable), payable, {
      code: Party,
      companyName: books.company.name,
      left: { amount: 5_000_000, partyName: 'Công ty Minh An', currency: null },
    });
  });

  describe('a partner merged into another (FIN-03 QT-13.4 c, FIN-13 QT-37)', () => {
    const merge = () => mergeThroughSuggestion(app, books.partners.songHong, books.partners.minhAn);

    it('E100 what the two owe one another is settled once they are one', async () => {
      await post([
        lineOf(payable, { debit: 5_000_000 }, minhAn()),
        lineOf(payable, { credit: 5_000_000 }, songHong()),
      ]);
      expect((await deactivate(payable)).code).toBe(EApiErrorCode.AccountHasBalance);

      await merge();

      expect((await deactivate(payable)).status).toBe(200);
    });

    it('E101 in a foreign currency too', async () => {
      await app.prisma.account.update({
        where: { id: payable.id },
        data: { tracksForeignCurrency: true },
      });
      await app.prisma.currency.create({ data: { code: 'USD', name: 'Đô la Mỹ', decimals: 2 } });
      const swap = (dollars: string, rate: string, from: object, to: object) => {
        const rated = {
          foreignAmount: dollars,
          lineExchangeRate: rate,
          rateType: EExchangeRateType.Actual,
        };
        return post(
          [
            lineOf(payable, { debit: 27_500_000 }, { ...from, ...rated }),
            lineOf(payable, { credit: 27_500_000 }, { ...to, ...rated }),
          ],
          { currencyCode: 'USD', exchangeRate: rate },
        );
      };
      // 100 dollars each way, and not a dong.
      await swap('1100', '25000', minhAn(), songHong());
      await swap('1000', '27500', songHong(), minhAn());
      await expectKept(await deactivate(payable), payable, {
        code: Currency,
        companyName: books.company.name,
        left: { amount: 100, partyName: null, currency: { code: 'USD', decimals: 2 } },
      });

      await merge();

      expect((await deactivate(payable)).status).toBe(200);
    });

    it('R60 what is still left is told of the partner kept, in one amount', async () => {
      const third = await app.prisma.partner.create({
        data: {
          code: 'DT-BA',
          name: 'Công ty Thứ Ba',
          isSupplier: true,
          createdById: clerk.userId,
          updatedById: clerk.userId,
        },
      });
      await post([
        lineOf(payable, { debit: 8_000_000 }, minhAn()),
        lineOf(payable, { credit: 5_000_000 }, songHong()),
        lineOf(payable, { credit: 3_000_000 }, { partnerId: third.id }),
      ]);

      await merge();

      await expectKept(await deactivate(payable), payable, {
        code: Party,
        companyName: books.company.name,
        left: { amount: 3_000_000, partyName: 'Công ty Sông Hồng', currency: null },
      });
    });
  });

  describe('what is left in a foreign currency', () => {
    let dollars: Account;

    beforeEach(async () => {
      await app.prisma.currency.create({ data: { code: 'USD', name: 'Đô la Mỹ', decimals: 2 } });
      dollars = await app.prisma.account.create({
        data: {
          code: '1388',
          name: 'Phải thu khác',
          level: 1,
          type: 'ASSET',
          balanceNature: 'DEBIT',
          tracksForeignCurrency: true,
        },
      });
      const rated = { rateType: EExchangeRateType.Actual };
      const bought = { foreignAmount: '1100', lineExchangeRate: '25000', ...rated };
      await post(
        [
          lineOf(dollars, { debit: 27_500_000 }, bought),
          lineOf(payable, { credit: 27_500_000 }, { ...songHong(), ...bought }),
        ],
        { currencyCode: 'USD', exchangeRate: '25000' },
      );
      const sold = { foreignAmount: '100', lineExchangeRate: '275000', ...rated };
      await post(
        [
          lineOf(payable, { debit: 27_500_000 }, { ...songHong(), ...sold }),
          lineOf(dollars, { credit: 27_500_000 }, sold),
        ],
        { currencyCode: 'USD', exchangeRate: '275000' },
      );
    });

    it('H09 names the currency once nothing is left in dong', async () => {
      await expectKept(await deactivate(dollars), dollars, {
        code: Currency,
        companyName: books.company.name,
        left: { amount: 1_000, partyName: null, currency: { code: 'USD', decimals: 2 } },
      });
    });

    it('E22 sends no amount to someone without View of FIN-13', async () => {
      await app.prisma.rolePermission.deleteMany({
        where: { permissionCode: { startsWith: EAuditModule.Fin13 } },
      });

      const reply = await deactivate(dollars);

      await expectKept(reply, dollars, {
        code: Currency,
        companyName: books.company.name,
        left: null,
      });
    });
  });

  it('E22 nor what is left in dong', async () => {
    await post(onExpense(12_500_000));
    await app.prisma.rolePermission.deleteMany({
      where: { permissionCode: { startsWith: EAuditModule.Fin13 } },
    });

    const reply = await deactivate(expense);

    await expectKept(reply, expense, {
      code: Total,
      companyName: books.company.name,
      left: null,
    });
    expect(JSON.stringify(reply.body)).not.toContain('12500000');
  });

  it('E20, E21 names another company only to someone who views it', async () => {
    await post(onExpense(3_850_000));
    const elsewhere = await clerkElsewhere(CompanyRole.CEO);

    const hidden = await deactivate(expense, elsewhere);
    await expectKept(hidden, expense, { code: HiddenCompany, companyName: null, left: null });
    expect(JSON.stringify(hidden.body)).not.toContain(books.company.name);

    await app.prisma.userCompanyRole.create({
      data: { userId: elsewhere.userId, companyId: books.company.id, role: CompanyRole.CEO },
    });
    await expectKept(await deactivate(expense, elsewhere), expense, {
      code: OtherCompany,
      companyName: books.company.name,
      left: null,
    });
  });

  it('H11, E25 lets go an account with a draft only, or settled, with its mapping rows', async () => {
    const draft = await journalApi(app.api, clerk).create(
      entryOf(books, [
        lineOf(vat, { debit: 1_000 }),
        lineOf(payable, { credit: 1_000 }, songHong()),
      ]),
    );
    expect(draft.status).toBe(201);
    expect((await deactivate(vat)).status).toBe(200);

    await post(onExpense(2_000));
    await post([lineOf(payable, { debit: 2_000 }, songHong()), lineOf(expense, { credit: 2_000 })]);
    // The cash flow row of 331 (4.19) keeps nothing in use.
    expect(await app.prisma.cashFlowMapping.count({ where: { contraAccountId: payable.id } })).toBe(
      1,
    );
    expect((await deactivate(payable)).status).toBe(200);
    expect((await deactivate(expense)).status).toBe(200);
  });

  describe('E26 beside a posting to the account', () => {
    const holdLog = (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`;
    const postExpense = () =>
      journalApi(app.api, clerk).create({ ...entryOf(books, onExpense(4_000_000)), post: true });

    it('sees what the posting under way leaves', async () => {
      const [posted, stopped] = await runInOrder(app, holdLog, postExpense, () =>
        deactivate(expense),
      );

      expect(savedJournalEntrySchema.parse(posted.data).postResult).toMatchObject({ posted: true });
      await expectKept(stopped, expense, {
        code: Total,
        companyName: books.company.name,
        left: { amount: 4_000_000, partyName: null, currency: null },
      });
    });

    it('lets no entry in once it is out of use', async () => {
      const [stopped, posted] = await runInOrder(
        app,
        holdLog,
        () => deactivate(expense),
        postExpense,
      );

      expect(stopped.status).toBe(200);
      expect(posted.status).not.toBe(201);
      expect(await app.prisma.journalEntry.count({ where: { status: 'POSTED' } })).toBe(0);
    });
  });

  it('R08 gives up on an account held too long, then works', async () => {
    const letGo = await holdRows(
      app,
      (tx) => tx.$queryRaw`SELECT "id" FROM "accounts" WHERE "id" = ${expense.id} FOR SHARE`,
    );

    const busy = await deactivate(expense);
    await letGo();

    expect([busy.status, busy.code]).toEqual([409, EApiErrorCode.LedgerBusy]);
    expect(await statusOf(expense)).toBe('ACTIVE');
    expect((await deactivate(expense)).status).toBe(200);
  });
});
