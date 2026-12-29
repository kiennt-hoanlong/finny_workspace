import { randomUUID } from 'node:crypto';
import {
  ACCOUNTING_CURRENCY,
  EApiErrorCode,
  EAuditSource,
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IWorkingCompany,
} from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import {
  Account,
  AccountingPeriod,
  FiscalYear,
  JournalEntry,
  Prisma,
  User,
  VoucherType,
} from '@prisma/client';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { AppException } from '../src/common/exceptions/app.exception';
import { fromDateColumn, toDateColumn } from '../src/database/date-column';
import { composeCycle } from '../src/modules/journal/journal-numbering.rules';
import {
  IDocumentNumberCheck,
  JournalNumberingService,
} from '../src/modules/journal/journal-numbering.service';
import { LedgerBalanceService, TBalanceSign } from '../src/modules/journal/ledger-balance.service';
import { LedgerCatalogService } from '../src/modules/journal/ledger-catalog.service';
import { LedgerWriteService } from '../src/modules/journal/ledger-write.service';
import { createCompany, createUser } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

/** Voucher types and currencies survive the reset of the database: the rows of this file say so. */
const OWN = 'ZB';
const FOREIGN = `${OWN}U`;
const RATE = 25_000;
const DOCUMENT_DATE = '2027-01-12';

const audit = composeSystemAuditContext(EAuditSource.Schedule);

type TEntryData = Prisma.JournalEntryUncheckedCreateInput;
type TLineData = Omit<
  Prisma.JournalEntryLineUncheckedCreateInput,
  'journalEntryId' | 'companyId' | 'postingDate' | 'lineNo' | 'contraAccountText'
>;

interface IBooks {
  company: IWorkingCompany;
  year: FiscalYear;
  january: AccountingPeriod;
  december: AccountingPeriod;
}

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/** A promise somebody else settles. */
const createGate = () => {
  let open = (): void => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open: () => open(), opened };
};

/**
 * FIN-13 P1-T07 and P1-T08: the balances that posting moves and the numbers it gives, against the
 * real database, where the unique keys, the row locks and the concurrency are.
 */
describe('LedgerBalanceService and JournalNumberingService (e2e)', () => {
  let app: ITestApp;
  let ledger: LedgerWriteService;
  let catalog: LedgerCatalogService;
  let balances: LedgerBalanceService;
  let numbering: JournalNumberingService;
  let user: User;
  let books: IBooks;
  let voucherType: VoucherType;
  /** 6427, 1111, 1122 (foreign currency), 131 (partner, foreign currency), 141 (employee). */
  let accounts: Record<'expense' | 'cash' | 'bank' | 'receivable' | 'advance', Account>;
  /** Whether this file added the accounting currency, and takes it away at the end. */
  let addedDong = false;

  const dropOwnCatalogues = async (): Promise<void> => {
    await app.prisma.voucherType.deleteMany({ where: { code: { startsWith: OWN } } });
    await app.prisma.currency.deleteMany({ where: { code: { startsWith: OWN } } });
  };

  const openBooks = async (): Promise<IBooks> => {
    const company = await createCompany(app);
    const year = await app.prisma.fiscalYear.create({
      data: {
        companyId: company.id,
        year: 2027,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-12-31'),
      },
    });
    const periodOf = (number: number, startDate: string, endDate: string) =>
      app.prisma.accountingPeriod.create({
        data: {
          companyId: company.id,
          fiscalYearId: year.id,
          number,
          startDate: toDateColumn(startDate),
          endDate: toDateColumn(endDate),
        },
      });
    const january = await periodOf(1, '2027-01-01', '2027-01-31');
    const december = await periodOf(12, '2027-12-01', '2027-12-31');
    return { company, year, january, december };
  };

  const addAccount = (code: string, flags: Partial<Prisma.AccountUncheckedCreateInput> = {}) =>
    app.prisma.account.create({
      data: {
        code,
        name: `Tài khoản ${code}`,
        level: 1,
        type: 'ASSET',
        balanceNature: 'DEBIT',
        ...flags,
      },
    });

  const draft = (over: Partial<TEntryData> = {}): TEntryData => ({
    companyId: books.company.id,
    status: EJournalEntryStatus.Draft,
    kind: EJournalEntryKind.Normal,
    origin: EJournalEntryOrigin.Manual,
    postingDate: toDateColumn('2027-01-12'),
    documentDate: toDateColumn('2027-01-12'),
    fiscalYearId: books.year.id,
    periodId: books.january.id,
    documentTypeId: voucherType.id,
    documentNumberSource: EDocumentNumberSource.System,
    inputMode: EJournalEntryInputMode.Line,
    currencyCode: ACCOUNTING_CURRENCY,
    totalAmount: 1,
    createdById: user.id,
    updatedById: user.id,
    ...over,
  });

  /** A draft and its lines, in one transaction: the debits equal the credits. */
  const save = (lines: TLineData[], over: Partial<TEntryData> = {}): Promise<JournalEntry> =>
    app.prisma.$transaction(async (tx) => {
      const total = lines.reduce((sum, line) => sum + Number(line.debit ?? 0), 0);
      const entry = await tx.journalEntry.create({ data: draft({ totalAmount: total, ...over }) });
      await tx.journalEntryLine.createMany({
        data: lines.map((line, index) => ({
          journalEntryId: entry.id,
          companyId: entry.companyId,
          postingDate: entry.postingDate,
          lineNo: index + 1,
          contraAccountText: '',
          ...line,
        })),
      });
      return entry;
    });

  /** A dong entry: Nợ 6427, Có 1111. */
  const saveExpense = (amount = 1_000_000, over: Partial<TEntryData> = {}): Promise<JournalEntry> =>
    save(
      [
        { accountId: accounts.expense.id, debit: amount },
        { accountId: accounts.cash.id, credit: amount },
      ],
      over,
    );

  const readAccounts = async (tx: Prisma.TransactionClient) =>
    catalog.readAccounts(
      tx,
      books.company.id,
      Object.values(accounts).map(({ id }) => id),
      { lock: true },
    );

  const apply = (entryIds: string[], sign: TBalanceSign) =>
    ledger.run(books.company.id, { audit }, async (tx) => ({
      result: await balances.applyEntries(tx, {
        companyId: books.company.id,
        entryIds,
        accounts: await readAccounts(tx),
        sign,
        at: new Date(),
      }),
      auditEntries: [],
    }));

  const accountRows = () =>
    app.prisma.accountBalance.findMany({
      where: { companyId: books.company.id },
      select: {
        accountId: true,
        currencyCode: true,
        debit: true,
        credit: true,
        foreignDebit: true,
        foreignCredit: true,
      },
      orderBy: [{ accountId: 'asc' }, { currencyCode: 'asc' }],
    });

  const partyRows = () =>
    app.prisma.accountPartyBalance.findMany({
      where: { companyId: books.company.id },
      select: {
        accountId: true,
        currencyCode: true,
        partnerId: true,
        employeeId: true,
        partyKey: true,
        debit: true,
        credit: true,
        foreignDebit: true,
        foreignCredit: true,
      },
      orderBy: [{ accountId: 'asc' }, { partyKey: 'asc' }],
    });

  /** A row of the balances with its amounts as numbers, the order of `accountRows`. */
  const row = (
    account: Account,
    currencyCode: string,
    amounts: Partial<Record<'debit' | 'credit' | 'foreignDebit' | 'foreignCredit', number>>,
  ) => ({
    accountId: account.id,
    currencyCode,
    debit: new Prisma.Decimal(amounts.debit ?? 0),
    credit: new Prisma.Decimal(amounts.credit ?? 0),
    foreignDebit: new Prisma.Decimal(amounts.foreignDebit ?? 0),
    foreignCredit: new Prisma.Decimal(amounts.foreignCredit ?? 0),
  });

  const addPartner = () =>
    app.prisma.partner.create({
      data: {
        code: `${OWN}${randomUUID().slice(0, 8)}`,
        name: 'Công ty Thử Nghiệm',
        isCustomer: true,
        createdById: user.id,
        updatedById: user.id,
      },
    });

  const hire = async () => {
    const department = await app.prisma.department.create({
      data: { companyId: books.company.id, code: `${OWN}-D`, name: 'Phòng thử' },
    });
    return app.prisma.employee.create({
      data: {
        companyId: books.company.id,
        code: `${OWN}-E`,
        fullName: 'Nhân viên thử',
        departmentId: department.id,
      },
    });
  };

  /**
   * What posting (data-design 5.2) does with the two services, steps 3 to 8: lock the rules, check
   * the document number, give the numbers, write them with the status, add the lines.
   */
  const post = (entry: JournalEntry) =>
    ledger.run(books.company.id, { audit }, async (tx) => {
      const at = new Date();
      const companyId = books.company.id;
      const postingDate = fromDateColumn(entry.postingDate);
      const documentDate = fromDateColumn(entry.documentDate ?? entry.postingDate);
      // D-01: the accounts first, then the numbering rules.
      const postingAccounts = await readAccounts(tx);
      const lookups = await numbering.lockNumbering(tx, companyId, {
        postingDate,
        documentTypeId: entry.documentTypeId,
        documentDate,
      });
      const { document } = lookups;
      if (document === null || entry.documentTypeId === null) {
        throw new Error('The draft has no document');
      }
      const issues = await numbering.findDocumentNumberIssues(tx, companyId, {
        entryId: entry.id,
        origin: entry.origin,
        source: entry.documentNumberSource,
        documentTypeId: entry.documentTypeId,
        documentDate,
        documentNumber: entry.documentNumber,
        lookup: document,
        posting: true,
      });
      if (issues.length > 0) {
        throw new AppException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          EApiErrorCode.JournalEntryPostBlocked,
          'Blocked',
          { details: issues },
        );
      }
      const given =
        entry.documentNumberSource === EDocumentNumberSource.System
          ? await numbering.issueDocumentNumber(tx, companyId, {
              documentTypeId: entry.documentTypeId,
              documentDate,
              lookup: document,
              at,
            })
          : null;
      const [entryNumber] = await numbering.issueEntryNumbers(tx, companyId, {
        postingDate,
        lookup: lookups.entry,
        count: 1,
        at,
      });
      if (entryNumber === undefined) {
        throw new Error('No entry number');
      }
      const cycle = composeCycle(
        document.rule?.resetCycle ?? null,
        documentDate,
        document.fiscalYear,
      );
      const posted = await tx.journalEntry.update({
        where: { id: entry.id },
        data: {
          status: EJournalEntryStatus.Posted,
          entryNumber: entryNumber.number,
          entryNumberSeq: entryNumber.seq,
          postedById: user.id,
          postedAt: at,
          checksum: 'a'.repeat(64),
          checksumVersion: 1,
          documentDate: toDateColumn(documentDate),
          documentNumber: given?.number ?? entry.documentNumber,
          documentSequenceId: given?.sequenceId ?? null,
          documentCycleKey: given?.cycleKey ?? cycle.key,
          expectedDocumentNumber: null,
          version: { increment: 1 },
        },
      });
      await balances.applyEntries(tx, {
        companyId,
        entryIds: [entry.id],
        accounts: postingAccounts,
        sign: 1,
        at,
      });
      return { result: posted, auditEntries: [] };
    });

  /** The check of a draft that types its document number, by default. */
  const typed = async (
    documentNumber: string,
    over: Partial<IDocumentNumberCheck> = {},
  ): Promise<IDocumentNumberCheck> => {
    const documentDate = over.documentDate ?? DOCUMENT_DATE;
    const [lookup] = await catalog.resolveNumberingRules(
      app.prisma,
      books.company.id,
      [{ voucherTypeId: voucherType.id, date: documentDate }],
      { lock: false },
    );
    if (lookup === undefined) {
      throw new Error('No lookup');
    }
    return {
      entryId: null,
      origin: EJournalEntryOrigin.Manual,
      source: EDocumentNumberSource.Manual,
      documentTypeId: voucherType.id,
      documentDate,
      documentNumber,
      lookup,
      posting: true,
      ...over,
    };
  };

  const check = (ask: IDocumentNumberCheck) =>
    numbering.findDocumentNumberIssues(app.prisma, books.company.id, ask);

  beforeAll(async () => {
    app = await startApp();
    ledger = app.get(LedgerWriteService);
    catalog = app.get(LedgerCatalogService);
    balances = app.get(LedgerBalanceService);
    numbering = app.get(JournalNumberingService);
    // The currency every balance in dong is kept under: no migration adds it. Not as the base
    // currency, which other files add under their own code (one base currency at most).
    const dong = await app.prisma.currency.findUnique({ where: { code: ACCOUNTING_CURRENCY } });
    if (dong === null) {
      await app.prisma.currency.create({
        data: { code: ACCOUNTING_CURRENCY, name: 'Đồng Việt Nam', decimals: 0 },
      });
      addedDong = true;
    }
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await dropOwnCatalogues();
    await app.prisma.currency.create({ data: { code: FOREIGN, name: 'Đô la thử', decimals: 2 } });
    user = await createUser(app);
    books = await openBooks();
    voucherType = await app.prisma.voucherType.create({
      data: {
        code: `${OWN}-PKT`,
        name: 'Phiếu kế toán',
        retention: 'TEN_YEARS',
        defaultPrefix: 'PKT',
      },
    });
    accounts = {
      expense: await addAccount('6427', { type: 'EXPENSE' }),
      cash: await addAccount('1111'),
      bank: await addAccount('1122', { tracksForeignCurrency: true }),
      receivable: await addAccount('131', { tracksPartner: true, tracksForeignCurrency: true }),
      advance: await addAccount('141', { requiresEmployee: true }),
    };
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropOwnCatalogues();
    if (addedDong) {
      await app.prisma.currency.delete({ where: { code: ACCOUNTING_CURRENCY } });
    }
    await app.close();
  });

  describe('LedgerBalanceService.applyEntries', () => {
    it('adds two lines of one account into one row, and taking the entry away gives zero', async () => {
      const entry = await save([
        { accountId: accounts.expense.id, debit: 400_000 },
        { accountId: accounts.expense.id, debit: 600_000 },
        { accountId: accounts.cash.id, credit: 1_000_000 },
      ]);
      const other = await saveExpense(250_000);

      await expect(apply([entry.id, other.id], 1)).resolves.toEqual({
        accountRows: 2,
        partyRows: 0,
      });
      const added = [
        row(accounts.expense, ACCOUNTING_CURRENCY, { debit: 1_250_000 }),
        row(accounts.cash, ACCOUNTING_CURRENCY, { credit: 1_250_000 }),
      ];
      expect(await accountRows()).toEqual(
        [...added].sort((a, b) => a.accountId.localeCompare(b.accountId)),
      );

      await apply([entry.id], -1);
      await apply([other.id], -1);

      const zero = [
        row(accounts.expense, ACCOUNTING_CURRENCY, {}),
        row(accounts.cash, ACCOUNTING_CURRENCY, {}),
      ];
      expect(await accountRows()).toEqual(
        [...zero].sort((a, b) => a.accountId.localeCompare(b.accountId)),
      );
      expect(await partyRows()).toEqual([]);
    });

    it('keeps a party line under the partner or the employee its account follows', async () => {
      const partner = await addPartner();
      const employee = await hire();
      const entry = await save([
        { accountId: accounts.receivable.id, debit: 120_000, partnerId: partner.id },
        // The partner it names is whom 131 is kept for, the employee only where there is none.
        {
          accountId: accounts.receivable.id,
          debit: 80_000,
          partnerId: partner.id,
          employeeId: employee.id,
        },
        { accountId: accounts.receivable.id, debit: 50_000, employeeId: employee.id },
        { accountId: accounts.advance.id, debit: 300_000, employeeId: employee.id },
        // 6427 follows no party: the employee on its line keeps no party balance.
        { accountId: accounts.expense.id, debit: 100_000, employeeId: employee.id },
        { accountId: accounts.cash.id, credit: 650_000 },
      ]);

      await expect(apply([entry.id], 1)).resolves.toMatchObject({ partyRows: 3 });

      const party = {
        foreignDebit: new Prisma.Decimal(0),
        foreignCredit: new Prisma.Decimal(0),
        credit: new Prisma.Decimal(0),
        currencyCode: ACCOUNTING_CURRENCY,
      };
      expect(await partyRows()).toEqual(
        expect.arrayContaining([
          {
            ...party,
            accountId: accounts.receivable.id,
            partnerId: partner.id,
            employeeId: null,
            partyKey: `P:${partner.id}`,
            debit: new Prisma.Decimal(200_000),
          },
          {
            ...party,
            accountId: accounts.receivable.id,
            partnerId: null,
            employeeId: employee.id,
            partyKey: `E:${employee.id}`,
            debit: new Prisma.Decimal(50_000),
          },
          {
            ...party,
            accountId: accounts.advance.id,
            partnerId: null,
            employeeId: employee.id,
            partyKey: `E:${employee.id}`,
            debit: new Prisma.Decimal(300_000),
          },
        ]),
      );
      expect(await partyRows()).toHaveLength(3);
    });

    it('puts a foreign line in the bucket of its currency and every other line in VND', async () => {
      const partner = await addPartner();
      const foreign = await save(
        [
          { accountId: accounts.bank.id, debit: 2_500_000, foreignAmount: 100 },
          {
            accountId: accounts.receivable.id,
            credit: 2_500_000,
            foreignAmount: 100,
            partnerId: partner.id,
          },
          { accountId: accounts.expense.id, debit: 250_000 },
          { accountId: accounts.bank.id, credit: 250_000, foreignAmount: 10 },
        ],
        { currencyCode: FOREIGN, exchangeRate: RATE },
      );
      const dong = await save([
        { accountId: accounts.bank.id, debit: 1_000_000 },
        { accountId: accounts.cash.id, credit: 1_000_000 },
      ]);

      await apply([foreign.id, dong.id], 1);

      expect(await accountRows()).toEqual(
        expect.arrayContaining([
          row(accounts.bank, FOREIGN, {
            debit: 2_500_000,
            credit: 250_000,
            foreignDebit: 100,
            foreignCredit: 10,
          }),
          row(accounts.bank, ACCOUNTING_CURRENCY, { debit: 1_000_000 }),
          row(accounts.receivable, FOREIGN, { credit: 2_500_000, foreignCredit: 100 }),
          row(accounts.expense, ACCOUNTING_CURRENCY, { debit: 250_000 }),
          row(accounts.cash, ACCOUNTING_CURRENCY, { credit: 1_000_000 }),
        ]),
      );
      expect(await accountRows()).toHaveLength(5);
      expect(await partyRows()).toEqual([
        expect.objectContaining({
          accountId: accounts.receivable.id,
          currencyCode: FOREIGN,
          partyKey: `P:${partner.id}`,
          credit: new Prisma.Decimal(2_500_000),
          foreignCredit: new Prisma.Decimal(100),
        }),
      ]);
    });

    it('refuses to run without the account of a line, and moves nothing', async () => {
      const entry = await saveExpense();

      const refused = ledger.run(books.company.id, { audit }, async (tx) => ({
        result: await balances.applyEntries(tx, {
          companyId: books.company.id,
          entryIds: [entry.id],
          accounts: new Map(),
          sign: 1,
          at: new Date(),
        }),
        auditEntries: [],
      }));

      await expect(refused).rejects.toThrow(/accounts/);
      expect(await accountRows()).toEqual([]);
    });
  });

  describe('entry numbers', () => {
    const issueOne = (tx: Prisma.TransactionClient) =>
      catalog
        .resolveNumberingRules(
          tx,
          books.company.id,
          [{ voucherTypeId: null, date: '2027-01-12' }],
          {
            lock: true,
          },
        )
        .then(([lookup]) => {
          if (lookup === undefined) {
            throw new Error('No lookup');
          }
          return numbering.issueEntryNumbers(tx, books.company.id, {
            postingDate: '2027-01-12',
            lookup,
            count: 1,
            at: new Date(),
          });
        });

    it('gives two transactions at once consecutive numbers, without a gap or a repeat', async () => {
      // The counter alone, without the lock of the books: the second waits on its row.
      const isIssued = createGate();
      const goOn = createGate();
      const first = app.prisma.$transaction(async (tx) => {
        const numbers = await issueOne(tx);
        isIssued.open();
        await goOn.opened;
        return numbers;
      });
      await isIssued.opened;
      const second = app.prisma.$transaction((tx) => issueOne(tx));
      // Long enough for the second to reach the counter and wait there.
      await pause(200);
      goOn.open();

      const given = (await Promise.all([first, second])).flat();

      expect(given.map(({ number }) => number).sort()).toEqual(['BT-2027-00001', 'BT-2027-00002']);
      expect(given.map(({ seq }) => seq).sort()).toEqual([1, 2]);
    });

    it('numbers two postings at once one after the other, and takes a failed one back', async () => {
      const [one, two, three] = await Promise.all([saveExpense(), saveExpense(), saveExpense()]);

      const posted = await Promise.all([post(one), post(two)]);
      const failed = ledger.run(books.company.id, { audit }, async (tx) => {
        await issueOne(tx);
        throw new Error('The posting fails after its number');
      });
      await expect(failed).rejects.toThrow(/fails/);
      const third = await post(three);

      expect(posted.map(({ entryNumberSeq }) => entryNumberSeq).sort()).toEqual([1, 2]);
      expect(third.entryNumber).toBe('BT-2027-00003');
      expect(
        await numbering.findEntryNumberGaps(app.prisma, books.company.id, books.year.id),
      ).toEqual([]);
    });

    it('finds a lost number, and passes over it once an incident accepted it', async () => {
      await app.prisma.$transaction((tx) => issueOne(tx));
      const entry = await post(await saveExpense());
      const { company, year } = books;

      expect(entry.entryNumberSeq).toBe(2);
      expect(await numbering.findEntryNumberGaps(app.prisma, company.id, year.id)).toEqual([1]);

      const at = new Date();
      const gaps = { fiscalYearId: year.id, seqs: [1], incidentId: 'incident-1', at };
      await expect(numbering.acceptEntryNumberGaps(app.prisma, company.id, gaps)).resolves.toBe(1);
      await expect(numbering.acceptEntryNumberGaps(app.prisma, company.id, gaps)).resolves.toBe(0);
      expect(await numbering.findEntryNumberGaps(app.prisma, company.id, year.id)).toEqual([]);
    });
  });

  describe('document numbers', () => {
    it('numbers by the rule in force from its start number, and locks the rule', async () => {
      const rule = await app.prisma.numberingRule.create({
        data: {
          companyId: books.company.id,
          voucherTypeId: voucherType.id,
          prefix: 'PC',
          pattern: '{PREFIX}{YY}{MM}/{SEQ}',
          seqLength: 4,
          resetCycle: 'MONTHLY',
          startNumber: 50,
          effectiveFrom: toDateColumn('2027-01-01'),
        },
      });
      const expected = (documentDate: string) =>
        numbering.expectDocumentNumber(app.prisma, books.company.id, {
          documentTypeId: voucherType.id,
          documentDate,
        });

      expect(await expected(DOCUMENT_DATE)).toEqual({
        number: 'PC2701/0050',
        cycleKey: '2027-01',
        sequenceClosed: false,
        lastIssuedNumber: null,
      });
      const posted = await post(await saveExpense());

      expect(posted).toMatchObject({ documentNumber: 'PC2701/0050', documentCycleKey: '2027-01' });
      expect(await expected('2027-01-31')).toMatchObject({
        number: 'PC2701/0051',
        lastIssuedNumber: 'PC2701/0050',
      });
      expect(await expected('2027-02-01')).toMatchObject({ number: 'PC2702/0001' });
      expect(await expected('2026-12-20')).toEqual({
        number: null,
        cycleKey: null,
        sequenceClosed: false,
        lastIssuedNumber: null,
      });
      const locked = await app.prisma.numberingRule.findUniqueOrThrow({ where: { id: rule.id } });
      expect(locked.lockedAt).toEqual(posted.postedAt);
    });

    it('starts each cycle after the first from 1, not from the start number of the rule (QT-10 b)', async () => {
      await app.prisma.numberingRule.create({
        data: {
          companyId: books.company.id,
          voucherTypeId: voucherType.id,
          prefix: 'PC',
          pattern: '{PREFIX}-{YYYY}-{SEQ}',
          seqLength: 5,
          resetCycle: 'YEARLY',
          startNumber: 154,
          effectiveFrom: toDateColumn('2027-01-01'),
        },
      });
      const nextYear = await app.prisma.fiscalYear.create({
        data: {
          companyId: books.company.id,
          year: 2028,
          startDate: toDateColumn('2028-01-01'),
          endDate: toDateColumn('2028-12-31'),
          periods: {
            create: {
              number: 1,
              startDate: toDateColumn('2028-01-01'),
              endDate: toDateColumn('2028-01-31'),
            },
          },
        },
        include: { periods: true },
      });
      const nextOn = (documentDate: string) =>
        numbering.expectDocumentNumber(app.prisma, books.company.id, {
          documentTypeId: voucherType.id,
          documentDate,
        });

      expect(await nextOn('2028-01-03')).toMatchObject({ number: 'PC-2028-00001' });
      expect(await post(await saveExpense())).toMatchObject({ documentNumber: 'PC-2027-00154' });
      expect(await nextOn('2027-12-31')).toMatchObject({ number: 'PC-2027-00155' });
      expect(await nextOn('2028-01-03')).toMatchObject({
        number: 'PC-2028-00001',
        lastIssuedNumber: null,
      });
      const newYear = toDateColumn('2028-01-03');
      const first = await saveExpense(1_000_000, {
        postingDate: newYear,
        documentDate: newYear,
        fiscalYearId: nextYear.id,
        periodId: nextYear.periods[0]?.id,
      });
      expect(await post(first)).toMatchObject({
        documentNumber: 'PC-2028-00001',
        documentCycleKey: '2028',
      });
    });

    it('passes over a long run of typed numbers, and over one standing apart (UC 4.4 5c)', async () => {
      const typedSeqs = [...Array.from({ length: 205 }, (_seq, index) => index + 1), 207];
      await app.prisma.journalEntry.createMany({
        data: typedSeqs.map((seq) =>
          draft({
            status: EJournalEntryStatus.Posted,
            entryNumber: `TAY-${seq}`,
            entryNumberSeq: 1_000 + seq,
            postedById: user.id,
            postedAt: new Date(),
            checksum: 'a'.repeat(64),
            checksumVersion: 1,
            documentNumberSource: EDocumentNumberSource.Manual,
            documentNumber: `PKT-2027-${String(seq).padStart(5, '0')}`,
            documentCycleKey: '2027',
          }),
        ),
      });

      const first = await post(await saveExpense());
      const second = await post(await saveExpense());

      expect(first.documentNumber).toBe('PKT-2027-00206');
      expect(second.documentNumber).toBe('PKT-2027-00208');
    });

    it('reports a typed number an entry in the books carries, and one beyond the sequence', async () => {
      await post(await saveExpense());

      expect(await check(await typed('PKT-2027-00001'))).toEqual([
        {
          code: EJournalIssueCode.DocumentNumberDuplicate,
          severity: EJournalIssueSeverity.Error,
          field: 'documentNumber',
          params: { cycleKey: '2027' },
        },
      ]);
      expect(await check(await typed('PKT-2027-00001', { posting: false }))).toMatchObject([
        { severity: EJournalIssueSeverity.Warning },
      ]);
      expect(await check(await typed('PKT-2027-00007', { posting: false }))).toEqual([
        {
          code: EJournalIssueCode.DocumentNumberExceedsSequence,
          severity: EJournalIssueSeverity.Error,
          field: 'documentNumber',
          params: { lastIssuedNumber: 'PKT-2027-00001' },
        },
      ]);
      expect(await check(await typed('UNC-0125'))).toEqual([]);
    });

    it('frees a typed number again once its entry is cancelled', async () => {
      const kept = await post(
        await saveExpense(1_000_000, {
          documentNumberSource: EDocumentNumberSource.Manual,
          documentNumber: 'UNC-0125',
        }),
      );

      expect(await check(await typed('UNC-0125'))).toMatchObject([
        { code: EJournalIssueCode.DocumentNumberDuplicate },
      ]);
      expect(await check(await typed('UNC-0125', { entryId: kept.id }))).toEqual([]);
      expect(
        await check(await typed('UNC-0125', { origin: EJournalEntryOrigin.PayrollImport })),
      ).toEqual([]);

      await app.prisma.journalEntry.update({
        where: { id: kept.id },
        data: {
          status: EJournalEntryStatus.Cancelled,
          cancelledAt: new Date(),
          cancelledById: user.id,
          cancelReason: 'Lập nhầm',
        },
      });

      expect(await check(await typed('UNC-0125'))).toEqual([]);
    });

    it('refuses every number of the shape of a sequence that has given none', async () => {
      expect(await check(await typed('PKT-2027-00001'))).toEqual([
        expect.objectContaining({
          code: EJournalIssueCode.DocumentNumberExceedsSequence,
          params: { lastIssuedNumber: null },
        }),
      ]);
    });

    it('reports a closed sequence, and gives no number from it', async () => {
      await app.prisma.documentNumberSequence.create({
        data: {
          companyId: books.company.id,
          documentTypeId: voucherType.id,
          cycleKey: '2027',
          lastIssued: 12,
          firstIssuedAt: new Date(),
          closedAt: new Date(),
          closedByPeriodId: books.december.id,
        },
      });
      const entry = await saveExpense();
      const system = await typed('', { source: EDocumentNumberSource.System, entryId: entry.id });

      expect(await check(system)).toEqual([
        {
          code: EJournalIssueCode.DocumentSequenceClosed,
          severity: EJournalIssueSeverity.Error,
          field: 'documentNumber',
          params: { documentTypeName: 'Phiếu kế toán', cycleKey: '2027', lockedPeriod: '2027-12' },
        },
      ]);
      await expect(
        numbering.expectDocumentNumber(app.prisma, books.company.id, {
          documentTypeId: voucherType.id,
          documentDate: DOCUMENT_DATE,
        }),
      ).resolves.toEqual({
        number: 'PKT-2027-00013',
        cycleKey: '2027',
        sequenceClosed: true,
        lastIssuedNumber: 'PKT-2027-00012',
      });

      const refusal = await app.prisma
        .$transaction((tx) =>
          numbering.issueDocumentNumber(tx, books.company.id, {
            documentTypeId: voucherType.id,
            documentDate: DOCUMENT_DATE,
            lookup: system.lookup,
            at: new Date(),
          }),
        )
        .catch((error: unknown) => error);

      expect(refusal).toBeInstanceOf(AppException);
      expect(refusal).toMatchObject({
        code: EApiErrorCode.JournalEntryPostBlocked,
        details: [{ code: EJournalIssueCode.DocumentSequenceClosed }],
      });
    });

    it('asks for a typed number on a day the system gives none (QT-10 k)', async () => {
      const caughtUp = await typed('', {
        source: EDocumentNumberSource.System,
        documentDate: '2026-12-20',
      });

      expect(caughtUp.lookup.rule).toBeNull();
      expect(await check(caughtUp)).toEqual([
        expect.objectContaining({
          code: EJournalIssueCode.DocumentInfoMissing,
          params: { missing: ['documentNumber'] },
        }),
      ]);
    });
  });
});
