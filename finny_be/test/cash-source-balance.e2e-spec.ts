import {
  EApiErrorCode,
  EApprovalRequestStatus,
  EAuditModule,
  EExchangeRateType,
  EPermissionAction,
  FOREIGN_BANK_CODE,
  IJournalEntryLineInput,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { allow, PASSWORD, waitFor } from './support/actors';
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
import { holdRows, runInOrder } from './support/overlap';
import { fieldsRejectedSchema, mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { ApprovalCashSourceHasBalance, CashSourceHasBalance } = EApiErrorCode;

/** US-12, FIN-02 UC 4.16: a source the books leave something in stays in use (QT-59 g). */
describe('Cash sources and the books (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let ceo: IClerk;
  /** The dollar source TCB-USD on 1122. */
  let dollarsId: string;
  let dollarBankId: string;

  const call = (path: string, by: IClerk, options: object = {}): Promise<IReply> =>
    app.api.post(path, { token: by.token, companyId: by.companyId, ...options });
  const checkStop = (id: string) => call(`/cash-sources/${id}/deactivate/check`, clerk);
  const askStop = async (id: string) =>
    call(`/cash-sources/${id}/deactivate`, clerk, {
      body: { reason: 'Đóng tài khoản', expectedUpdatedAt: await versionOf(app, 'cashSource', id) },
    });
  const requestOf = (id: string) =>
    app.prisma.approvalRequest.findFirstOrThrow({
      where: { targetKey: id },
      orderBy: { createdAt: 'desc' },
    });
  const approve = async (id: string) =>
    call(`/approvals/${(await requestOf(id)).id}/approve`, ceo, { confirmPassword: PASSWORD });
  const statusOf = async (id: string) =>
    (await app.prisma.cashSource.findUniqueOrThrow({ where: { id } })).status;

  const party = () => ({ partnerId: books.partners.songHong.id });
  const send = (lines: IJournalEntryLineInput[], over: object = {}) =>
    journalApi(app.api, clerk).create({ ...entryOf(books, lines, over), post: true });
  const post = async (lines: IJournalEntryLineInput[], over: object = {}): Promise<void> => {
    expect(savedJournalEntrySchema.parse((await send(lines, over)).data).postResult).toMatchObject({
      posted: true,
      issues: [],
    });
  };
  const inDong = (amount: number) => [
    lineOf(books.accounts.bank, { debit: amount }, { fundSourceId: books.vietcombankId }),
    lineOf(books.accounts.payable, { credit: amount }, party()),
  ];
  /** Dollars in or out, worth `dong` in all. */
  const moveDollars = async (side: 'debit' | 'credit', dollars: number, dong: number) => {
    const account = await app.prisma.account.findUniqueOrThrow({ where: { id: dollarBankId } });
    const rate = String(dong / dollars);
    const rated = {
      foreignAmount: String(dollars),
      lineExchangeRate: rate,
      rateType: EExchangeRateType.Actual,
    };
    const other = side === 'debit' ? 'credit' : 'debit';
    await post(
      [
        lineOf(account, { [side]: dong }, { fundSourceId: dollarsId, ...rated }),
        lineOf(books.accounts.payable, { [other]: dong }, { ...party(), ...rated }),
      ],
      { currencyCode: 'USD', exchangeRate: rate },
    );
  };

  /** 3a: neither the press nor the request goes through, and nothing is sent to the CEO. */
  const expectKept = async (id: string, mentions: string[]): Promise<void> => {
    for (const reply of [await checkStop(id), await askStop(id)]) {
      expect(reply.status).toBe(409);
      expect(mentionsSchema.parse(reply.body)).toMatchObject({
        code: CashSourceHasBalance,
        mentions,
      });
    }
    expect(await app.prisma.approvalRequest.count()).toBe(0);
    expect(await app.prisma.notificationOutbox.count()).toBe(0);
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
    await allow(
      app,
      CompanyRole.CHIEF_ACCOUNTANT,
      [View, Create, Update, Delete].map((action) => [EAuditModule.Fin02, action]),
    );
    ceo = await registerClerk(app, books.company, CompanyRole.CEO, []);
    await app.prisma.company.update({
      where: { id: books.company.id },
      data: { allowDualRoles: true },
    });
    await app.prisma.currency.create({ data: { code: 'USD', name: 'Đô la Mỹ', decimals: 2 } });
    const account = await app.prisma.account.create({
      data: {
        code: '1122',
        name: 'Tiền gửi ngoại tệ',
        level: 1,
        type: 'ASSET',
        balanceNature: 'DEBIT',
        requiresCashSource: true,
        tracksForeignCurrency: true,
      },
    });
    dollarBankId = account.id;
    const source = await app.prisma.cashSource.create({
      data: {
        companyId: books.company.id,
        code: 'TCB-USD',
        name: 'Techcombank USD',
        kind: 'BANK',
        bankId: catalogues.bankId,
        accountNumber: '0011007654321',
        currencyCode: 'USD',
        accountId: account.id,
        custodianUserId: clerk.userId,
        status: 'ACTIVE',
      },
    });
    dollarsId = source.id;
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: 'PENDING' } })) === 0,
    ),
  );

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('asking to stop a source (Ngừng dùng 3a)', () => {
    it('E15, R03 is refused with what is left in dong', async () => {
      await post(inDong(12_500_000));

      await expectKept(books.vietcombankId, ['VCB', '12500000', 'VND', '0']);
    });

    it('H07 is refused with what is left in dollars when nothing is in dong', async () => {
      await moveDollars('debit', 1_150, 28_750_000);
      await moveDollars('credit', 1_000, 28_750_000);

      await expectKept(dollarsId, ['TCB-USD', '150', 'USD', '2']);
    });

    it('E14, E16 is refused with the dong whenever there are some', async () => {
      await moveDollars('debit', 1_000, 25_000_000);
      await moveDollars('credit', 1_000, 24_988_000);

      await expectKept(dollarsId, ['TCB-USD', '12000', 'VND', '0']);

      await moveDollars('debit', 160, 3_788_000);

      await expectKept(dollarsId, ['TCB-USD', '3800000', 'VND', '0']);
    });

    it('E102 adds cents exactly: 0,10 and 0,20 in, 0,30 out leave nothing', async () => {
      await moveDollars('debit', 0.1, 2_500);
      await moveDollars('debit', 0.2, 5_000);
      await moveDollars('credit', 0.3, 7_500);

      expect((await checkStop(dollarsId)).status).toBe(204);
    });

    it('E103 an overdrawn source is refused with the amount below zero', async () => {
      await post([
        lineOf(books.accounts.payable, { debit: 12_500_000 }, party()),
        lineOf(books.accounts.bank, { credit: 12_500_000 }, { fundSourceId: books.vietcombankId }),
      ]);

      await expectKept(books.vietcombankId, ['VCB', '-12500000', 'VND', '0']);
    });

    it('H08 goes to the CEO once settled, a draft left out', async () => {
      await post(inDong(2_000));
      await post([
        lineOf(books.accounts.payable, { debit: 2_000 }, party()),
        lineOf(books.accounts.bank, { credit: 2_000 }, { fundSourceId: books.vietcombankId }),
      ]);
      await journalApi(app.api, clerk).create(entryOf(books, inDong(5_000)));

      expect((await checkStop(books.vietcombankId)).status).toBe(204);
      expect(await app.prisma.approvalRequest.count()).toBe(0);
      expect((await askStop(books.vietcombankId)).status).toBe(200);
      expect((await approve(books.vietcombankId)).status).toBe(200);
      expect(await statusOf(books.vietcombankId)).toBe('INACTIVE');
    });
  });

  describe('the CEO confirming a stop (Xác nhận 2c)', () => {
    const expectWaiting = async (reply: IReply, id: string, code: string): Promise<void> => {
      expect(reply.status).toBe(409);
      expect(mentionsSchema.parse(reply.body)).toMatchObject({
        code: ApprovalCashSourceHasBalance,
        mentions: [code],
      });
      expect((await requestOf(id)).status).toBe(EApprovalRequestStatus.Pending);
      expect(await statusOf(id)).toBe('ACTIVE');
    };

    it('E17 is refused when dollars came in since', async () => {
      expect((await askStop(dollarsId)).status).toBe(200);
      await moveDollars('debit', 1_150, 28_750_000);
      await moveDollars('credit', 1_000, 28_750_000);

      await expectWaiting(await approve(dollarsId), dollarsId, 'TCB-USD');
    });

    it('R04, E86 is refused for dong too, after the requester being locked', async () => {
      const { vietcombankId } = books;
      expect((await askStop(vietcombankId)).status).toBe(200);
      await post(inDong(12_500_000));
      const setStatus = (status: 'LOCKED' | 'ACTIVE') =>
        app.prisma.user.update({ where: { id: clerk.userId }, data: { status } });

      await setStatus('LOCKED');
      const first = await approve(vietcombankId);
      await setStatus('ACTIVE');

      expect(first.code).toBe(EApiErrorCode.ApprovalRequesterInactive);
      await expectWaiting(await approve(vietcombankId), vietcombankId, 'VCB');
    });

    const holdLog = (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`;

    it('E18 sees what a posting under way leaves', async () => {
      const { vietcombankId } = books;
      await askStop(vietcombankId);

      const [posted, decided] = await runInOrder(
        app,
        holdLog,
        () => send(inDong(4_000_000)),
        () => approve(vietcombankId),
      );

      expect(savedJournalEntrySchema.parse(posted.data).postResult).toMatchObject({ posted: true });
      await expectWaiting(decided, vietcombankId, 'VCB');
    });

    it('E18 lets no entry in once the stop is confirmed', async () => {
      const { vietcombankId } = books;
      await askStop(vietcombankId);

      const [decided, posted] = await runInOrder(
        app,
        holdLog,
        () => approve(vietcombankId),
        () => send(inDong(4_000_000)),
      );

      expect(decided.status).toBe(200);
      // Kept as a draft, which has no balance.
      expect(savedJournalEntrySchema.parse(posted.data).postResult).toMatchObject({
        posted: false,
      });
      expect(await statusOf(vietcombankId)).toBe('INACTIVE');
      expect(await app.prisma.journalEntry.count({ where: { status: 'POSTED' } })).toBe(0);
    });

    it('answers that the books are busy when the source stays held, then goes through', async () => {
      const { vietcombankId } = books;
      await askStop(vietcombankId);
      const letGo = await holdRows(
        app,
        (tx) =>
          tx.$queryRaw`SELECT "id" FROM "cash_sources" WHERE "id" = ${vietcombankId} FOR SHARE`,
      );

      const busy = await approve(vietcombankId);
      await letGo();

      expect([busy.status, busy.code]).toEqual([409, EApiErrorCode.LedgerBusy]);
      expect((await approve(vietcombankId)).status).toBe(200);
    });
  });

  describe('"Ngân hàng nước ngoài" (Bảng 4.16 dòng 5, issue #79 việc 32)', () => {
    let foreignBankId: string;
    const draft = (over: object = {}) => ({
      code: 'DB-HL',
      name: 'Deutsche Bank',
      kind: 'BANK',
      bankId: foreignBankId,
      walletProvider: null,
      accountNumber: '0011005555555',
      branch: null,
      currencyCode: 'VND',
      accountId: books.accounts.bank.id,
      custodianUserId: clerk.userId,
      minBalance: null,
      maxCashBalance: null,
      confirmationFileId: null,
      ...over,
    });
    const setBank = (id: string, data: Prisma.CashSourceUncheckedUpdateInput = {}) =>
      app.prisma.cashSource.update({
        where: { id },
        data: { bankId: foreignBankId, ...data },
      });

    beforeEach(async () => {
      const bank = await app.prisma.bank.findUniqueOrThrow({ where: { code: FOREIGN_BANK_CODE } });
      foreignBankId = bank.id;
    });

    it.each([
      ['BANK', {}],
      ['E_WALLET', { accountNumber: null }],
      ['CASH', { accountNumber: null, maxCashBalance: 1_000_000 }],
    ])('R58 is not taken for a new source of the kind %s', async (kind, over) => {
      for (const path of ['/cash-sources/check', '/cash-sources']) {
        const isSent = path === '/cash-sources';
        const reply = await call(path, clerk, {
          body: { ...draft({ kind, ...over }), ...(isSent && { reason: 'Mở mới' }) },
        });

        expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toContainEqual({
          field: 'bankId',
          code: EApiErrorCode.CashSourceBankRequired,
          mentions: [],
        });
      }
      expect(await app.prisma.cashSource.count()).toBe(2);
      expect(await app.prisma.approvalRequest.count()).toBe(0);
    });

    it('a bank not in the catalogue is refused the same', async () => {
      const reply = await call('/cash-sources/check', clerk, {
        body: draft({ bankId: '6f1c2a34-0000-4000-8000-00000000000a' }),
      });

      expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toEqual([
        { field: 'bankId', code: EApiErrorCode.CashSourceBankRequired, mentions: [] },
      ]);
    });

    it.each(['ACTIVE', 'INACTIVE'] as const)(
      'E97 a source that has it, %s, keeps it while its name changes',
      async (status) => {
        const form = Object.fromEntries(
          Object.entries(draft()).filter(([field]) => !['custodianUserId', 'code'].includes(field)),
        );
        const source = await setBank(books.vietcombankId, { status });

        const reply = await app.api.patch(`/cash-sources/${source.id}`, {
          token: clerk.token,
          companyId: clerk.companyId,
          body: {
            ...form,
            name: 'Tên mới',
            accountNumber: source.accountNumber,
            expectedUpdatedAt: await versionOf(app, 'cashSource', source.id),
          },
        });

        expect(reply.status).toBe(200);
        expect(
          await app.prisma.cashSource.findUniqueOrThrow({ where: { id: source.id } }),
        ).toMatchObject({ name: 'Tên mới', bankId: foreignBankId });
      },
    );

    it('E98 a source waiting with it is still confirmed', async () => {
      const kept = await call('/cash-sources', clerk, {
        body: { ...draft({ bankId: catalogues.bankId }), reason: 'Mở mới' },
      });
      expect(kept.status).toBe(201);
      const { id } = await app.prisma.cashSource.findFirstOrThrow({ where: { code: 'DB-HL' } });
      await setBank(id);

      expect((await approve(id)).status).toBe(200);
      expect(await statusOf(id)).toBe('ACTIVE');
    });
  });
});
