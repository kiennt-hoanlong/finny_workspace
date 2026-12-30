import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EBooksVersion,
  EJournalEntryStatus,
  ELedgerPartnerCode,
  EMisaEntryState,
  EPermissionAction,
  GENERAL_JOURNAL_PAGE_SIZE,
} from '@finny/shared';
import { Account, CompanyRole, LockStatus } from '@prisma/client';
import { z } from 'zod';
import { toDateColumn } from '../src/database/date-column';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  consultingLines,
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
import {
  cancelledEntriesPrintSchema,
  generalJournalLineSchema,
  generalJournalPrintSchema,
  journalEntryPrintSchema,
} from './support/journal-read-schemas';
import { journalEntryDetailSchema, savedJournalEntrySchema } from './support/journal-schemas';
import {
  accountLedgerPrintSchema,
  accountLedgerSchema,
  partyBalancesPrintSchema,
  partyBalancesSchema,
  trialBalancePrintSchema,
  trialBalanceSchema,
} from './support/ledger-schemas';
import { editOf, misaEntryDetailSchema, misaVersionApi } from './support/misa-version';

const { View, AmendPosted } = EPermissionAction;
const MILLION = 1_000_000;

/**
 * FIN-13 UC 4.7 bước 7, 9 and 10, UC 4.8 bước 7: the prints of "Sổ Nhật ký chung", of a ledger, of the
 * two tables of balances, of the cancelled entries of a fiscal year and of one entry, and the line
 * "In" each leaves in the audit log (FIN-21).
 */
describe('Prints of the books (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;

  const send = (path: string, body: object, clerk: IClerk = books.accountant) =>
    app.api.post(path, { token: clerk.token, companyId: clerk.companyId, body });
  const printJournal = (body: object, clerk?: IClerk) =>
    send('/general-journal/prints', body, clerk);
  const printCancelled = (fiscalYear: number, clerk?: IClerk) =>
    send('/journal-entries/cancelled-prints', { fiscalYear }, clerk);

  const readJournalPrint = async (body: object, clerk?: IClerk) => {
    const reply = await printJournal(body, clerk);
    expect(reply.status).toBe(200);
    return generalJournalPrintSchema.parse(reply.data);
  };
  const readCancelledPrint = async (fiscalYear: number, clerk?: IClerk) => {
    const reply = await printCancelled(fiscalYear, clerk);
    expect(reply.status).toBe(200);
    return cancelledEntriesPrintSchema.parse(reply.data);
  };

  const post = async (body: object): Promise<string> => {
    const reply = await journalApi(app.api, books.accountant).create({ ...body, post: true });
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry.id;
  };
  const on = (day: string, over: object = {}) =>
    entryOf(books, consultingLines(books), { postingDate: day, documentDate: day, ...over });

  /** What route 3.3 leaves on a posted entry (QT-28). */
  const cancel = (id: string, cancelledAt = new Date()) =>
    app.prisma.journalEntry.update({
      where: { id },
      data: {
        status: EJournalEntryStatus.Cancelled,
        cancelledById: books.accountant.userId,
        cancelledAt,
        cancelReason: 'Ghi trùng',
      },
    });

  const lock = (id: string) =>
    app.prisma.accountingPeriod.update({ where: { id }, data: { status: LockStatus.LOCKED } });

  const printsOnRecord = () =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Print },
      orderBy: { seq: 'asc' },
    });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    await app.prisma.user.update({
      where: { id: books.accountant.userId },
      data: { name: 'Lê Thị Bình' },
    });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('Sổ Nhật ký chung', () => {
    it('S5: holds every line at once, in the order of the screen, with the totals', async () => {
      // More lines than a page of the screen, posted before the entry of an earlier day.
      const long = await post(
        entryOf(books, [
          ...Array.from({ length: GENERAL_JOURNAL_PAGE_SIZE }, () =>
            lineOf(books.accounts.expense, { debit: MILLION }),
          ),
          lineOf(
            books.accounts.payable,
            { credit: GENERAL_JOURNAL_PAGE_SIZE * MILLION },
            { partnerId: books.partners.songHong.id, description: 'Phải trả Sông Hồng' },
          ),
        ]),
      );
      const earlier = await post(on('2027-01-05'));
      const from = Date.now();

      const print = await readJournalPrint({ periodId: books.january.id });

      expect(print.lines).toHaveLength(GENERAL_JOURNAL_PAGE_SIZE + 4);
      expect(print.lines.map(({ entryId, lineNo }) => [entryId, lineNo])).toEqual([
        ...[1, 2, 3].map((lineNo) => [earlier, lineNo]),
        ...Array.from({ length: GENERAL_JOURNAL_PAGE_SIZE + 1 }, (_, at) => [long, at + 1]),
      ]);
      const onScreen = await Promise.all(
        [1, 2].map(async (page) => {
          const { data } = await app.api.get(
            `/general-journal?periodId=${books.january.id}&page=${page}`,
            { token: books.accountant.token, companyId: books.accountant.companyId },
          );
          return z.array(generalJournalLineSchema).parse(data);
        }),
      );
      expect(print.lines).toEqual(
        onScreen.flat().map((line) => ({
          entryId: line.entryId,
          entryNumber: line.entryNumber,
          lineNo: line.lineNo,
          postingDate: line.postingDate,
          documentNumber: line.documentNumber,
          description: line.description,
          accountCode: line.account.code,
          debit: line.debit,
          credit: line.credit,
        })),
      );
      expect(print).toMatchObject({
        companyName: books.company.name,
        printedBy: 'Lê Thị Bình',
        range: { from: '2027-01-01', to: '2027-01-31' },
        totalDebit: 83 * MILLION,
        totalCredit: 83 * MILLION,
      });
      expect(Date.parse(print.printedAt)).toBeGreaterThanOrEqual(from);
      expect(Date.parse(print.printedAt)).toBeLessThanOrEqual(Date.now());
    });

    it('says whether a period of its days is still open', async () => {
      await post(on('2027-01-12'));
      const january = { periodId: books.january.id };
      const both = { from: '2027-01-15', to: '2027-02-10' };
      await post(on('2027-01-20'));

      expect((await readJournalPrint(january)).hasOpenPeriod).toBe(true);
      await lock(books.january.id);

      expect((await readJournalPrint(january)).hasOpenPeriod).toBe(false);
      // February, of which these days hold some, is open.
      expect((await readJournalPrint(both)).hasOpenPeriod).toBe(true);
      expect((await readJournalPrint({ from: '2027-01-15', to: '2027-01-31' })).hasOpenPeriod).toBe(
        false,
      );
      await lock(books.february.id);
      expect((await readJournalPrint(both)).hasOpenPeriod).toBe(false);
    });

    it('keeps the lines the filters of the screen keep', async () => {
      const consulting = await post(on('2027-01-12'));
      const rent = await post(on('2027-01-15', { description: 'Thuê văn phòng' }));
      const january = { periodId: books.january.id };

      const found = await readJournalPrint({ ...january, q: 'thue van phong' });
      const missing = await readJournalPrint({ ...january, missingAttachment: true });

      expect(new Set(found.lines.map(({ entryId }) => entryId))).toEqual(new Set([rent]));
      expect(found).toMatchObject({ totalDebit: 33 * MILLION, totalCredit: 33 * MILLION });
      expect(new Set(missing.lines.map(({ entryId }) => entryId))).toEqual(
        new Set([consulting, rent]),
      );
    });

    it('names the filters it was made under, which its head says (bước 7)', async () => {
      await post(on('2027-01-12'));
      const january = { periodId: books.january.id };
      const refOf = ({ id, code, name }: { id: string; code: string; name: string }) => ({
        id,
        code,
        name,
      });

      const narrowed = await readJournalPrint({
        ...january,
        accountId: books.accounts.payable.id,
        documentTypeId: books.voucherType.id,
        partnerId: books.partners.songHong.id,
        createdById: books.accountant.userId,
      });

      expect(narrowed.lines).toHaveLength(1);
      expect(narrowed.filters).toEqual({
        account: refOf(books.accounts.payable),
        documentType: refOf(books.voucherType),
        partner: refOf(books.partners.songHong),
        employee: null,
        createdBy: { id: books.accountant.userId, name: 'Lê Thị Bình' },
      });
      expect(Object.values((await readJournalPrint(january)).filters)).toEqual(
        Array.from({ length: 5 }, () => null),
      );
    });

    it('QT-57 h: prints the version asked for', async () => {
      const id = await post(on('2027-01-12'));
      const chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        AmendPosted,
      ]);
      const misa = misaVersionApi(app, chief);
      const detail = misaEntryDetailSchema.parse((await misa.read(id)).data);
      const edited = await misa.edit(id, editOf(detail, { description: 'Chi phí theo MISA' }));
      expect(edited.status).toBe(200);
      const january = { periodId: books.january.id };

      const original = await readJournalPrint(january);
      const ofMisa = await readJournalPrint({ ...january, version: EBooksVersion.Misa });
      const closed = await printJournal({
        ...january,
        version: EBooksVersion.Misa,
        misaState: EMisaEntryState.Closed,
      });

      expect(new Set(original.lines.map(({ description }) => description))).toEqual(
        new Set(['Chi phí tư vấn tháng 1']),
      );
      expect(new Set(ofMisa.lines.map(({ description }) => description))).toEqual(
        new Set(['Chi phí theo MISA']),
      );
      expect(closed.code).toBe(EApiErrorCode.BookPrintEmpty);
    });

    it('QT-59 d: hides pay on paper from whoever does not see it on screen', async () => {
      const wages: Account = await app.prisma.account.create({
        data: {
          code: '334',
          name: 'Phải trả người lao động',
          level: 1,
          type: 'LIABILITY',
          balanceNature: 'CREDIT',
        },
      });
      await post(
        entryOf(books, [
          lineOf(books.accounts.expense, { debit: 50 * MILLION }),
          lineOf(wages, { credit: 30 * MILLION }, { description: 'Lương anh An' }),
          lineOf(wages, { credit: 20 * MILLION }, { description: 'Lương chị Bình' }),
        ]),
      );
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

      const print = await readJournalPrint({ periodId: books.january.id }, viewer);

      expect(
        print.lines.map(({ accountCode, credit, description }) => [
          accountCode,
          credit,
          description,
        ]),
      ).toEqual([
        ['6427', 0, 'Chi phí tư vấn tháng 1'],
        ['334', 50 * MILLION, null],
      ]);
    });

    it('leaves a line "In" in the audit log, with the filters and the number of lines', async () => {
      await post(on('2027-01-12'));

      await readJournalPrint({ periodId: books.january.id, q: 'tư vấn' });

      expect(await printsOnRecord()).toEqual([
        expect.objectContaining({
          module: EAuditModule.Fin13,
          objectType: EAuditObjectType.Screen,
          companyId: books.company.id,
          actorId: books.accountant.userId,
          before: null,
          after: {
            screen: 'GENERAL_JOURNAL',
            rowCount: 3,
            filter: {
              periodId: books.january.id,
              q: 'tư vấn',
              from: '2027-01-01',
              to: '2027-01-31',
            },
          },
        }),
      ]);
    });

    it('BOOK_PRINT_EMPTY: prints nothing, and records nothing, when no line is left', async () => {
      await post(on('2027-01-12'));

      for (const body of [
        { periodId: books.february.id },
        { periodId: books.january.id, q: 'không có' },
      ]) {
        const reply = await printJournal(body);
        expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.BookPrintEmpty]);
      }
      expect(await printsOnRecord()).toEqual([]);
    });

    it('refuses a page, half a range and a MISA filter on the original books', async () => {
      await post(on('2027-01-12'));

      for (const body of [
        { periodId: books.january.id, page: 1 },
        { from: '2027-01-01' },
        { periodId: books.january.id, misaState: EMisaEntryState.Open },
      ]) {
        const reply = await printJournal(body);
        expect([body, reply.status, reply.code]).toEqual([
          body,
          400,
          EApiErrorCode.ValidationFailed,
        ]);
      }
      expect(await printsOnRecord()).toEqual([]);
    });
  });

  describe('Sổ cái, sổ chi tiết (bước 7)', () => {
    const JANUARY = 'from=2027-01-01&to=2027-01-31';
    const printLedger = (accountId: string, query: string, clerk?: IClerk) =>
      send(`/ledger/accounts/${accountId}/prints?${query}`, {}, clerk);
    const readLedgerPrint = async (accountId: string, query: string, clerk?: IClerk) => {
      const reply = await printLedger(accountId, query, clerk);
      expect(reply.status).toBe(200);
      return accountLedgerPrintSchema.parse(reply.data);
    };

    it('holds the ledger on screen, names what narrows it, and says whether its period is open', async () => {
      await post(on('2027-01-12'));
      const { payable } = books.accounts;
      const { id, code, name } = books.partners.songHong;
      const query = `${JANUARY}&partnerId=${id}&q=tu%20van`;
      const { data } = await app.api.get(`/ledger/accounts/${payable.id}?${query}`, {
        token: books.accountant.token,
        companyId: books.accountant.companyId,
      });

      const print = await readLedgerPrint(payable.id, query);

      expect(print.ledger).toEqual(accountLedgerSchema.parse(data));
      expect(print.ledger.lines).toHaveLength(1);
      expect(print.filters).toEqual({
        partner: { id, code, name },
        employee: null,
        department: null,
        project: null,
        expenseItem: null,
        fundSource: null,
      });
      expect(print).toMatchObject({
        companyName: books.company.name,
        printedBy: 'Lê Thị Bình',
        hasOpenPeriod: true,
      });
      await lock(books.january.id);
      expect((await readLedgerPrint(payable.id, query)).hasOpenPeriod).toBe(false);
    });

    it('prints an account without a movement in the days: its balances stand (3a)', async () => {
      await post(on('2027-01-12'));

      const { ledger } = await readLedgerPrint(
        books.accounts.payable.id,
        'from=2027-02-01&to=2027-02-28',
      );

      expect(ledger.lines).toEqual([]);
      expect(ledger.openingBalance?.amount).toBe(33 * MILLION);
      expect(ledger.closingBalance).toEqual(ledger.openingBalance);
    });

    it('QT-59 d: adds up on paper the pay its reader may not see', async () => {
      const wages: Account = await app.prisma.account.create({
        data: {
          code: '334',
          name: 'Phải trả người lao động',
          level: 1,
          type: 'LIABILITY',
          balanceNature: 'CREDIT',
        },
      });
      await post(
        entryOf(books, [
          lineOf(books.accounts.expense, { debit: 50 * MILLION }),
          lineOf(wages, { credit: 30 * MILLION }, { description: 'Lương anh An' }),
          lineOf(wages, { credit: 20 * MILLION }, { description: 'Lương chị Bình' }),
        ]),
      );
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

      const { ledger } = await readLedgerPrint(wages.id, JANUARY, viewer);

      expect(
        ledger.lines.map(({ credit, description, payrollMasked }) => [
          credit,
          description,
          payrollMasked,
        ]),
      ).toEqual([[50 * MILLION, null, true]]);
    });

    it('leaves a line "In" in the audit log, with the filters and the codes it names partners by', async () => {
      await post(on('2027-01-12'));
      const { payable } = books.accounts;
      const cashier = await registerClerk(app, books.company, CompanyRole.CASHIER, []);

      const refused = await printLedger(payable.id, JANUARY, cashier);
      const missing = await printLedger(randomUUID(), JANUARY);
      await readLedgerPrint(payable.id, `${JANUARY}&partnerCode=${ELedgerPartnerCode.Posted}`);

      expect([refused.status, missing.status]).toEqual([403, 404]);
      expect(await printsOnRecord()).toEqual([
        expect.objectContaining({
          module: EAuditModule.Fin13,
          objectType: EAuditObjectType.Screen,
          companyId: books.company.id,
          actorId: books.accountant.userId,
          after: {
            screen: 'ACCOUNT_LEDGER',
            rowCount: 1,
            filter: {
              accountId: payable.id,
              from: '2027-01-01',
              to: '2027-01-31',
              partnerCode: ELedgerPartnerCode.Posted,
            },
          },
        }),
      ]);
    });
  });

  describe('Bảng cân đối số phát sinh, Số dư theo đối tượng (UC 4.8 bước 7)', () => {
    const periodOf = ({ id }: { id: string }) => `fromPeriodId=${id}&toPeriodId=${id}`;
    const readScreen = async (path: string, clerk: IClerk = books.accountant) => {
      const { token, companyId } = clerk;
      return (await app.api.get(`/ledger/${path}`, { token, companyId })).data;
    };
    const readTrialPrint = async (query: string, clerk?: IClerk) => {
      const reply = await send(`/ledger/trial-balance/prints?${query}`, {}, clerk);
      expect(reply.status).toBe(200);
      return trialBalancePrintSchema.parse(reply.data);
    };
    const readPartyPrint = async (query: string, clerk?: IClerk) => {
      const reply = await send(`/ledger/party-balances/prints?${query}`, {}, clerk);
      expect(reply.status).toBe(200);
      return partyBalancesPrintSchema.parse(reply.data);
    };

    it('holds the table on screen, and says whether its period is open', async () => {
      await post(on('2027-01-12'));
      const january = periodOf(books.january);
      const ofPayable = `accountId=${books.accounts.payable.id}&${january}`;

      const trial = await readTrialPrint(`${january}&includeZero=true`);
      const parties = await readPartyPrint(ofPayable);

      expect(trial.balance).toEqual(
        trialBalanceSchema.parse(await readScreen(`trial-balance?${january}&includeZero=true`)),
      );
      expect(trial.balance.rows.length).toBeGreaterThan(0);
      expect(parties.balances).toEqual(
        partyBalancesSchema.parse(await readScreen(`party-balances?${ofPayable}`)),
      );
      expect(parties.balances.rows.map(({ party }) => party?.code)).toEqual([
        books.partners.songHong.code,
      ]);
      const head = { companyName: books.company.name, printedBy: 'Lê Thị Bình' };
      expect([trial, parties]).toEqual([
        expect.objectContaining({ ...head, hasOpenPeriod: true }),
        expect.objectContaining({ ...head, hasOpenPeriod: true }),
      ]);

      await lock(books.january.id);
      expect((await readTrialPrint(january)).hasOpenPeriod).toBe(false);
      expect((await readPartyPrint(ofPayable)).hasOpenPeriod).toBe(false);
      // One period of the range is enough.
      const { january: first, february: last } = books;
      const bothMonths = `fromPeriodId=${first.id}&toPeriodId=${last.id}`;
      expect((await readTrialPrint(bothMonths)).hasOpenPeriod).toBe(true);
    });

    it('QT-57 h: prints the version asked for', async () => {
      const { expense, payable } = books.accounts;
      const id = await post(on('2027-01-12'));
      const chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        AmendPosted,
      ]);
      const misa = misaVersionApi(app, chief);
      const detail = misaEntryDetailSchema.parse((await misa.read(id)).data);
      const lines = [
        lineOf(expense, { debit: 40 * MILLION }),
        lineOf(payable, { credit: 40 * MILLION }, { partnerId: books.partners.songHong.id }),
      ];
      expect((await misa.edit(id, editOf(detail, { lines }))).status).toBe(200);

      /** What 331 owes at the end of the period, on each of the two prints. */
      const readOwed = async (version: EBooksVersion) => {
        const query = `${periodOf(books.january)}&version=${version}`;
        const { balance } = await readTrialPrint(query);
        const { balances } = await readPartyPrint(`accountId=${payable.id}&${query}`);
        const row = balance.rows.find(({ account }) => account.id === payable.id);
        return [row?.closingCredit, balances.total.closingCredit];
      };

      expect(await readOwed(EBooksVersion.Original)).toEqual([33 * MILLION, 33 * MILLION]);
      expect(await readOwed(EBooksVersion.Misa)).toEqual([40 * MILLION, 40 * MILLION]);
    });

    it('QT-59 d: has one row for the employees, for who may not see pay', async () => {
      const wages: Account = await app.prisma.account.create({
        data: {
          code: '3341',
          name: 'Phải trả công nhân viên',
          level: 1,
          type: 'LIABILITY',
          balanceNature: 'CREDIT',
          requiresEmployee: true,
        },
      });
      const department = await app.prisma.department.create({
        data: { companyId: books.company.id, code: 'KTX', name: 'Kế toán' },
      });
      const hire = (code: string, fullName: string) =>
        app.prisma.employee.create({
          data: { companyId: books.company.id, departmentId: department.id, code, fullName },
        });
      const an = await hire('NV901', 'Nguyễn An');
      const binh = await hire('NV902', 'Lê Bình');
      await post(
        entryOf(books, [
          lineOf(books.accounts.expense, { debit: 50 * MILLION }),
          lineOf(wages, { credit: 30 * MILLION }, { employeeId: an.id }),
          lineOf(wages, { credit: 20 * MILLION }, { employeeId: binh.id }),
        ]),
      );
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);
      const query = `accountId=${wages.id}&${periodOf(books.january)}`;

      const { balances } = await readPartyPrint(query, viewer);

      expect(balances.rows).toEqual([
        expect.objectContaining({
          party: null,
          payrollMasked: true,
          closingCredit: 50 * MILLION,
        }),
      ]);
      expect(balances.total.closingCredit).toBe(50 * MILLION);
      const seen = await readPartyPrint(query);
      expect(seen.balances.rows.map(({ party }) => party?.code)).toEqual(['NV901', 'NV902']);
    });

    it('leaves a line "In" in the audit log, and none when there is nothing to print', async () => {
      const january = periodOf(books.january);
      const cashier = await registerClerk(app, books.company, CompanyRole.CASHIER, []);

      const empty = await send(`/ledger/trial-balance/prints?${january}`, {});
      expect([empty.status, empty.code]).toEqual([422, EApiErrorCode.BookPrintEmpty]);
      await post(on('2027-01-12'));
      const refused = await send(`/ledger/trial-balance/prints?${january}`, {}, cashier);
      expect(refused.status).toBe(403);
      const untracked = `accountId=${books.accounts.expense.id}&${january}`;
      const notTracked = await send(`/ledger/party-balances/prints?${untracked}`, {});
      expect([notTracked.status, notTracked.code]).toEqual([
        422,
        EApiErrorCode.AccountNotPartyTracked,
      ]);
      expect(await printsOnRecord()).toEqual([]);

      const { balance } = await readTrialPrint(`${january}&includeZero=true`);
      const { payable } = books.accounts;
      await readPartyPrint(`accountId=${payable.id}&${january}`);

      const periods = { fromPeriodId: books.january.id, toPeriodId: books.january.id };
      expect((await printsOnRecord()).map(({ actorId, after }) => [actorId, after])).toEqual([
        [
          books.accountant.userId,
          {
            screen: 'TRIAL_BALANCE',
            rowCount: balance.rows.length,
            filter: { ...periods, includeZero: true },
          },
        ],
        [
          books.accountant.userId,
          {
            screen: 'PARTY_BALANCES',
            rowCount: 1,
            filter: { ...periods, accountId: payable.id },
          },
        ],
      ]);
    });
  });

  describe('Phiếu kế toán (UC 4.2 bước 10, UC 4.7 bước 9)', () => {
    const printEntry = (id: string, body: object = {}, clerk?: IClerk) =>
      send(`/journal-entries/${id}/prints`, body, clerk);
    const readEntryPrint = async (id: string, body?: object, clerk?: IClerk) => {
      const reply = await printEntry(id, body, clerk);
      expect(reply.status).toBe(200);
      return journalEntryPrintSchema.parse(reply.data);
    };

    it('prints an entry of any status, as its page shows it, for whoever only holds "Xem"', async () => {
      const draft = await journalApi(app.api, books.accountant).create(on('2027-01-12'));
      const draftId = savedJournalEntrySchema.parse(draft.data).entry.id;
      const posted = await post(on('2027-01-12'));
      const cancelled = await post(on('2027-01-15'));
      await cancel(cancelled);
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

      for (const [id, status, entryNumber] of [
        [draftId, EJournalEntryStatus.Draft, null],
        [posted, EJournalEntryStatus.Posted, 'BT-2027-00001'],
        [cancelled, EJournalEntryStatus.Cancelled, 'BT-2027-00002'],
      ] as const) {
        const print = await readEntryPrint(id, {}, viewer);
        const page = await journalApi(app.api, viewer).read(id);

        expect(print).toMatchObject({
          companyName: books.company.name,
          entry: { id, status, entryNumber },
        });
        expect(print.entry).toEqual(journalEntryDetailSchema.parse(page.data));
      }
    });

    it('QT-57 h: prints what the entry says in the version asked for', async () => {
      const id = await post(on('2027-01-12'));
      const chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        AmendPosted,
      ]);
      const misa = misaVersionApi(app, chief);
      const detail = misaEntryDetailSchema.parse((await misa.read(id)).data);
      const edited = await misa.edit(id, editOf(detail, { description: 'Chi phí theo MISA' }));
      expect(edited.status).toBe(200);

      const original = await readEntryPrint(id);
      const ofMisa = await readEntryPrint(id, { version: EBooksVersion.Misa });

      expect(original.entry.description).toBe('Chi phí tư vấn tháng 1');
      expect(ofMisa.entry.description).toBe('Chi phí theo MISA');
    });

    it('prints what was edited in the MISA version once its original is cancelled (UC 4.20)', async () => {
      const id = await post(on('2027-01-12'));
      const chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
        View,
        AmendPosted,
      ]);
      const misa = misaVersionApi(app, chief);
      const detail = misaEntryDetailSchema.parse((await misa.read(id)).data);
      const edited = await misa.edit(id, editOf(detail, { description: 'Chi phí theo MISA' }));
      expect(edited.status).toBe(200);
      await cancel(id);

      const { entry } = await readEntryPrint(id, { version: EBooksVersion.Misa });

      // It is on the books of that version; the status is the one of its original.
      expect(entry).toMatchObject({
        status: EJournalEntryStatus.Cancelled,
        description: 'Chi phí theo MISA',
        cancelReason: 'Ghi trùng',
      });
      const inBooks = await readJournalPrint({
        periodId: books.january.id,
        version: EBooksVersion.Misa,
      });
      expect(new Set(inBooks.lines.map(({ entryId }) => entryId))).toEqual(new Set([id]));
    });

    it('QT-59 d: adds up on paper the pay its reader may not see', async () => {
      const wages: Account = await app.prisma.account.create({
        data: {
          code: '334',
          name: 'Phải trả người lao động',
          level: 1,
          type: 'LIABILITY',
          balanceNature: 'CREDIT',
        },
      });
      const id = await post(
        entryOf(books, [
          lineOf(books.accounts.expense, { debit: 50 * MILLION }),
          lineOf(wages, { credit: 30 * MILLION }, { description: 'Lương anh An' }),
          lineOf(wages, { credit: 20 * MILLION }, { description: 'Lương chị Bình' }),
        ]),
      );
      const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

      const { entry } = await readEntryPrint(id, {}, viewer);

      expect(
        entry.lines.map(({ account, credit, description, payrollMasked }) => [
          account.code,
          credit,
          description,
          payrollMasked,
        ]),
      ).toEqual([
        ['6427', 0, null, false],
        ['334', 50 * MILLION, null, true],
      ]);
    });

    it('leaves a line "In" in the audit log, and none when there is nothing to print', async () => {
      const id = await post(on('2027-01-12'));
      const cashier = await registerClerk(app, books.company, CompanyRole.CASHIER, []);

      const missing = await printEntry(randomUUID());
      const refused = await printEntry(id, {}, cashier);
      await readEntryPrint(id);

      expect([missing.status, missing.code]).toEqual([404, EApiErrorCode.JournalEntryNotFound]);
      expect(refused.status).toBe(403);
      expect(await printsOnRecord()).toEqual([
        expect.objectContaining({
          module: EAuditModule.Fin13,
          objectType: EAuditObjectType.Screen,
          companyId: books.company.id,
          actorId: books.accountant.userId,
          after: {
            screen: 'JOURNAL_ENTRY',
            rowCount: 3,
            filter: {
              entryId: id,
              entryNumber: 'BT-2027-00001',
              version: EBooksVersion.Original,
            },
          },
        }),
      ]);
    });
  });

  describe('Bảng kê bút toán đã hủy', () => {
    it('holds the cancelled entries of the year by number, and nothing else', async () => {
      const first = await post(on('2027-02-10'));
      const second = await post(on('2027-01-05', { description: 'Thuê văn phòng' }));
      await post(on('2027-01-12'));
      const draft = await journalApi(app.api, books.accountant).create(on('2027-01-12'));
      expect(draft.status).toBe(201);
      await cancel(second, new Date('2027-01-25T02:30:00.000Z'));
      await cancel(first);

      const print = await readCancelledPrint(2027);

      expect(print).toMatchObject({
        companyName: books.company.name,
        printedBy: 'Lê Thị Bình',
        fiscalYear: 2027,
      });
      expect(print.entries.map(({ id }) => id)).toEqual([first, second]);
      expect(print.entries[1]).toEqual({
        id: second,
        entryNumber: 'BT-2027-00002',
        postingDate: '2027-01-05',
        documentTypeName: 'Phiếu kế toán',
        documentNumber: 'PKT-2027-00002',
        description: 'Thuê văn phòng',
        totalAmount: 33 * MILLION,
        cancelledBy: { id: books.accountant.userId, name: 'Lê Thị Bình' },
        cancelledAt: '2027-01-25T02:30:00.000Z',
        cancelReason: 'Ghi trùng',
      });
      expect(await printsOnRecord()).toEqual([
        expect.objectContaining({
          module: EAuditModule.Fin13,
          objectType: EAuditObjectType.Screen,
          companyId: books.company.id,
          after: {
            screen: 'CANCELLED_ENTRIES',
            rowCount: 2,
            filter: { fiscalYear: 2027 },
          },
        }),
      ]);
    });

    it('S2 (10b): prints nothing, and records nothing, for a year without one', async () => {
      await cancel(await post(on('2027-01-12')));
      await app.prisma.fiscalYear.create({
        data: {
          companyId: books.company.id,
          year: 2026,
          startDate: toDateColumn('2026-01-01'),
          endDate: toDateColumn('2026-12-31'),
        },
      });

      const reply = await printCancelled(2026);

      expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.BookPrintEmpty]);
      expect(await printsOnRecord()).toEqual([]);
    });

    it('refuses what is not a year', async () => {
      for (const body of [{}, { fiscalYear: '2027' }, { fiscalYear: 20_270 }]) {
        const reply = await send('/journal-entries/cancelled-prints', body);
        expect([body, reply.status, reply.code]).toEqual([
          body,
          400,
          EApiErrorCode.ValidationFailed,
        ]);
      }
    });
  });

  it('is there for whoever holds "Xem", of a company only looked at too', async () => {
    await cancel(await post(on('2027-01-12')));
    await post(on('2027-01-15'));
    const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);
    await app.prisma.company.update({
      where: { id: books.company.id },
      data: { status: 'INACTIVE' },
    });

    expect((await readJournalPrint({ periodId: books.january.id }, viewer)).lines).toHaveLength(3);
    expect((await readCancelledPrint(2027, viewer)).entries).toHaveLength(1);
    const { id } = books.january;
    const january = `fromPeriodId=${id}&toPeriodId=${id}`;
    const table = await send(`/ledger/trial-balance/prints?${january}`, {}, viewer);
    expect(table.status).toBe(200);
  });

  it('is refused to whoever does not see the journal', async () => {
    await cancel(await post(on('2027-01-12')));
    const cashier = await registerClerk(app, books.company, CompanyRole.CASHIER, []);

    expect((await printJournal({}, cashier)).status).toBe(403);
    expect((await printCancelled(2027, cashier)).status).toBe(403);
    expect((await app.api.post('/general-journal/prints', { body: {} })).status).toBe(401);
    expect(await printsOnRecord()).toEqual([]);
  });
});
