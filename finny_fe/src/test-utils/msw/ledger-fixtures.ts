import {
  EBooksVersion,
  EEntrySide,
  ELedgerPartyKind,
  EMisaEntryLabel,
  EMisaEntryState,
} from '@finny/shared';

import { bookPrintHeadFixture } from './journal-book-fixtures';

import type {
  IAccountLedger,
  IAccountLedgerPrint,
  IBalanceFigures,
  IBalanceRowFigures,
  ICodedRef,
  ILedgerAccount,
  ILedgerDayRange,
  ILedgerLine,
  ILedgerLineEntry,
  ILedgerParty,
  ILedgerRange,
  IMisaEntryStanding,
  IPartyBalanceRow,
  IPartyBalances,
  IPartyBalancesPrint,
  ISidedAmount,
  ITrialBalance,
  ITrialBalancePrint,
  ITrialBalanceRow,
} from '@finny/shared';

// The books of Mindra in 01/2027, as the designs of UC 4.7 to 4.9 draw them: the trial balance,
// the balances by party and the ledgers below show the same entries, so a figure of one table is
// the sum of the lines of the ledger it opens.

const debit = (amount: number): ISidedAmount => ({ side: EEntrySide.Debit, amount });
const credit = (amount: number): ISidedAmount => ({ side: EEntrySide.Credit, amount });

const account = (
  code: string,
  name: string,
  tracking: Partial<Pick<ILedgerAccount, 'tracksParty' | 'tracksForeignCurrency'>> = {},
): ILedgerAccount => ({
  id: `acc-${code}`,
  code,
  name,
  tracksParty: false,
  tracksForeignCurrency: false,
  ...tracking,
});

const cash = account('111', 'Tiền mặt');
const foreignDeposits = account('1122', 'Tiền gửi ngân hàng ngoại tệ', {
  tracksForeignCurrency: true,
});
const receivables = account('131', 'Phải thu của khách hàng', { tracksParty: true });
const advances = account('141', 'Tạm ứng', { tracksParty: true });
const payables = account('331', 'Phải trả cho người bán', { tracksParty: true });
const vatPayable = account('3331', 'Thuế giá trị gia tăng phải nộp', { tracksParty: true });
const wages = account('3341', 'Phải trả công nhân viên', { tracksParty: true });
const purchasedServices = account('6427', 'Chi phí dịch vụ mua ngoài');

const partner = (id: string, code: string, name: string): ILedgerParty => ({
  id,
  code,
  name,
  kind: ELedgerPartyKind.Partner,
});

const minhAn = partner('pt-125', 'DT00125', 'Công ty TNHH Vật tư Minh An');
const songHong = partner('pt-150', 'DT00150', 'Công ty TNHH Sông Hồng');
const hoaSen = partner('pt-126', 'DT00126', 'Công ty CP In Hoa Sen');
const saoMai = partner('pt-127', 'DT00127', 'Công ty TNHH Văn phòng phẩm Sao Mai');
const taxOffice = partner('pt-003', 'DT00003', 'Cục Thuế thành phố Hà Nội');
const borrower: ILedgerParty = {
  id: 'emp-1',
  code: 'NV001',
  name: 'Lê Quốc Bảo',
  kind: ELedgerPartyKind.Employee,
};

/** A whole period, with the period before it. */
const period = (from: string, to: string, previousRange: ILedgerDayRange | null): ILedgerRange => ({
  from,
  to,
  startsPeriod: true,
  endsPeriod: true,
  isFirstPeriod: previousRange === null,
  previousRange,
});

const january = period('2027-01-01', '2027-01-31', { from: '2026-12-01', to: '2026-12-31' });

const entry = (year: number, number: number): ILedgerLineEntry => {
  const suffix = `${year}-${String(number).padStart(5, '0')}`;
  return { id: `je-${suffix}`, entryNumber: `BT-${suffix}`, documentNumber: `PKT-${suffix}` };
};

/** A line of entry `of` on the account of the ledger; what is left out is empty. */
const line = (
  of: ILedgerLineEntry,
  given: Pick<ILedgerLine, 'postingDate' | 'contraAccountText'> & Partial<ILedgerLine>,
): ILedgerLine => ({
  id: `${of.id}-line-1`,
  entry: of,
  description: null,
  debit: 0,
  credit: 0,
  balance: null,
  partner: null,
  employee: null,
  foreign: null,
  payrollMasked: false,
  misa: null,
  ...given,
});

const onLine = ({ id, code, name }: ICodedRef): ILedgerLine['partner'] => ({
  id,
  code,
  name,
  postedCode: code,
});

const rentLine = line(entry(2027, 2), {
  postingDate: '2027-01-12',
  description: 'Thuê văn phòng tháng 1',
  contraAccountText: '6427, 133',
  credit: 33_000_000,
  partner: onLine(songHong),
});
const repaymentLine = line(entry(2027, 3), {
  postingDate: '2027-01-15',
  description: 'Trả nợ Minh An',
  contraAccountText: '1121',
  debit: 25_000_000,
  partner: onLine(minhAn),
});
const serviceFeeLine = line(entry(2027, 4), {
  postingDate: '2027-01-20',
  description: 'Phí dịch vụ kế toán tháng 1',
  contraAccountText: '6427, 133',
  credit: 2_200_000,
  partner: onLine(songHong),
});
const stationeryLine = line(entry(2027, 5), {
  postingDate: '2027-01-22',
  description: 'Mua văn phòng phẩm',
  contraAccountText: '6423',
  credit: 4_000_000,
});
const stationeryRefundLine = line(entry(2027, 6), {
  postingDate: '2027-01-28',
  description: 'Hoàn tiền văn phòng phẩm trả lại',
  contraAccountText: '6423',
  debit: 4_000_000,
});

/** Design 4.9-02: "Sổ cái tài khoản 331 · Phải trả cho người bán", 01/01 to 31/01/2027. */
export const accountLedgerFixture: IAccountLedger = {
  account: payables,
  party: null,
  fundSource: null,
  range: january,
  openingBalance: credit(120_000_000),
  lines: [
    { ...rentLine, balance: credit(153_000_000) },
    { ...repaymentLine, balance: credit(128_000_000) },
    { ...serviceFeeLine, balance: credit(130_200_000) },
  ],
  lineCount: 3,
  totalDebit: 25_000_000,
  totalCredit: 35_200_000,
  closingBalance: credit(130_200_000),
  includesHiddenPay: false,
};

/**
 * Design 4.9-03, "Sổ chi tiết 331 · DT00150": the ledger narrowed to one partner. Its balances are
 * the partner's own: they open at 0 and close on its row of `partyBalancesFixture`. The drawing
 * leaves out the fee of 20/01, which the row needs to add up.
 */
export const subLedgerFixture: IAccountLedger = {
  ...accountLedgerFixture,
  party: songHong,
  openingBalance: debit(0),
  lines: [
    { ...rentLine, balance: credit(33_000_000) },
    { ...serviceFeeLine, balance: credit(35_200_000) },
  ],
  lineCount: 2,
  totalDebit: 0,
  closingBalance: credit(35_200_000),
  includesHiddenPay: false,
};

/** Design 4.7 "Sổ cái không phát sinh" (UC 4.7, 3a): no line, and the two balances still show. */
export const emptyAccountLedgerFixture: IAccountLedger = {
  account: foreignDeposits,
  party: null,
  fundSource: null,
  range: january,
  openingBalance: debit(300_000_000),
  lines: [],
  lineCount: 0,
  totalDebit: 0,
  totalCredit: 0,
  closingBalance: debit(300_000_000),
  includesHiddenPay: false,
};

/** The cash ledger of the whole period: what the 111 row of the trial balance opens. */
export const cashLedgerFixture: IAccountLedger = {
  account: cash,
  party: null,
  fundSource: null,
  range: january,
  openingBalance: debit(50_000_000),
  lines: [
    { ...stationeryLine, balance: debit(46_000_000) },
    { ...stationeryRefundLine, balance: debit(50_000_000) },
  ],
  lineCount: 2,
  totalDebit: 4_000_000,
  totalCredit: 4_000_000,
  closingBalance: debit(50_000_000),
  includesHiddenPay: false,
};

/**
 * Design 4.7 "Sổ cái 111, khoảng ngày": 10/01 to 24/01/2027 starts and ends inside a period. The
 * first row reads "Số dư đến hết 09/01/2027", the last day of `range.previousRange`.
 */
export const midPeriodAccountLedgerFixture: IAccountLedger = {
  ...cashLedgerFixture,
  range: {
    from: '2027-01-10',
    to: '2027-01-24',
    startsPeriod: false,
    endsPeriod: false,
    isFirstPeriod: false,
    previousRange: { from: '2027-01-01', to: '2027-01-09' },
  },
  lines: [{ ...stationeryLine, balance: debit(46_000_000) }],
  lineCount: 1,
  totalDebit: 0,
  closingBalance: debit(46_000_000),
  includesHiddenPay: false,
};

/** Design 4.9-06: 07/2025, the first period of the company. Nothing comes before: it opens at 0. */
export const firstPeriodAccountLedgerFixture: IAccountLedger = {
  account: cash,
  party: null,
  fundSource: null,
  range: period('2025-07-01', '2025-07-31', null),
  openingBalance: debit(0),
  lines: [
    line(entry(2025, 1), {
      postingDate: '2025-07-05',
      description: 'Rút tiền gửi về quỹ',
      contraAccountText: '1121',
      debit: 20_000_000,
      balance: debit(20_000_000),
    }),
  ],
  lineCount: 1,
  totalDebit: 20_000_000,
  totalCredit: 0,
  closingBalance: debit(20_000_000),
  includesHiddenPay: false,
};

const march = period('2027-03-01', '2027-03-31', { from: '2027-02-01', to: '2027-02-28' });

/**
 * UC 4.7, kiểm thêm 3: 3341 in 03/2027 as a reader who does not see pay gets it (QT-59 d). The
 * lines of the payroll entry are one row, without a description or an employee.
 */
export const maskedPayrollLedgerFixture: IAccountLedger = {
  account: wages,
  party: null,
  fundSource: null,
  range: march,
  openingBalance: debit(0),
  lines: [
    line(entry(2027, 31), {
      id: 'je-2027-00031-payroll-3341',
      postingDate: '2027-03-31',
      contraAccountText: '6421, 6422',
      credit: 420_000_000,
      balance: credit(420_000_000),
      payrollMasked: true,
    }),
  ],
  lineCount: 1,
  totalDebit: 0,
  totalCredit: 420_000_000,
  closingBalance: credit(420_000_000),
  includesHiddenPay: false,
};

/** Every ledger the default handler of 5.1 knows; the first of an account is its default. */
export const accountLedgerFixtures: IAccountLedger[] = [
  accountLedgerFixture,
  subLedgerFixture,
  emptyAccountLedgerFixture,
  cashLedgerFixture,
  midPeriodAccountLedgerFixture,
  firstPeriodAccountLedgerFixture,
  maskedPayrollLedgerFixture,
];

/** Where the entries above stand in the MISA version; the others are closed, with no label. */
const STANDINGS: Partial<Record<string, IMisaEntryStanding>> = {
  [rentLine.entry.id]: { state: EMisaEntryState.Open, labels: [EMisaEntryLabel.Edited] },
  [serviceFeeLine.entry.id]: { state: EMisaEntryState.Open, labels: [EMisaEntryLabel.LeftOpen] },
};

/** The same ledger in the MISA version of the books (UC 4.7 bước 14). */
const toMisaVersion = (ledger: IAccountLedger): IAccountLedger => ({
  ...ledger,
  lines: ledger.lines.map((each) => ({
    ...each,
    misa: STANDINGS[each.entry.id] ?? { state: EMisaEntryState.Closed, labels: [] },
  })),
});

const NO_FIGURES: IBalanceRowFigures = {
  openingDebit: 0,
  openingCredit: 0,
  periodDebit: 0,
  periodCredit: 0,
  closingDebit: 0,
  closingCredit: 0,
  foreign: null,
};

const figures = (given: Partial<IBalanceFigures>): IBalanceRowFigures => ({
  ...NO_FIGURES,
  ...given,
});

const trialRow = (
  { id, code, name, tracksParty }: ILedgerAccount,
  given: Partial<IBalanceFigures>,
  parent: ILedgerAccount | null = null,
): ITrialBalanceRow => ({
  account: { id, code, name },
  parentId: parent ? parent.id : null,
  level: parent ? 2 : 1,
  tracksParty,
  ...figures(given),
});

const deposits = account('112', 'Tiền gửi ngân hàng');
const taxes = account('333', 'Thuế và các khoản phải nộp Nhà nước');
const equity = account('411', 'Vốn đầu tư của chủ sở hữu');
const retainedEarnings = account('421', 'Lợi nhuận sau thuế chưa phân phối');
const overheads = account('642', 'Chi phí quản lý doanh nghiệp');

const capital = { openingCredit: 1_000_000_000, closingCredit: 1_000_000_000 };
const earnings = { openingCredit: 200_000_000, closingCredit: 200_000_000 };
const outputVat = { openingCredit: 60_000_000, closingCredit: 60_000_000 };

/**
 * Design 4.8-01: "Bảng cân đối số phát sinh" of 01/2027. 131 shows a debit and a credit balance at
 * once (QT-73). 333, 411 and 421 are the parents the drawing leaves out: a row never comes without
 * its parent.
 */
export const trialBalanceFixture: ITrialBalance = {
  range: january,
  rows: [
    trialRow(cash, {
      openingDebit: 50_000_000,
      periodDebit: 4_000_000,
      periodCredit: 4_000_000,
      closingDebit: 50_000_000,
    }),
    trialRow(deposits, {
      openingDebit: 1_100_000_000,
      periodCredit: 25_000_000,
      closingDebit: 1_075_000_000,
    }),
    trialRow(
      account('1121', 'Tiền gửi ngân hàng VND'),
      { openingDebit: 800_000_000, periodCredit: 25_000_000, closingDebit: 775_000_000 },
      deposits,
    ),
    trialRow(foreignDeposits, { openingDebit: 300_000_000, closingDebit: 300_000_000 }, deposits),
    trialRow(receivables, {
      openingDebit: 230_000_000,
      openingCredit: 10_000_000,
      closingDebit: 230_000_000,
      closingCredit: 10_000_000,
    }),
    trialRow(account('133', 'Thuế GTGT được khấu trừ'), {
      periodDebit: 3_200_000,
      closingDebit: 3_200_000,
    }),
    trialRow(advances, { openingDebit: 10_000_000, closingDebit: 10_000_000 }),
    trialRow(payables, {
      openingCredit: 120_000_000,
      periodDebit: 25_000_000,
      periodCredit: 35_200_000,
      closingCredit: 130_200_000,
    }),
    trialRow(taxes, outputVat),
    trialRow(vatPayable, outputVat, taxes),
    trialRow(equity, capital),
    trialRow(account('4111', 'Vốn góp của chủ sở hữu'), capital, equity),
    trialRow(retainedEarnings, earnings),
    trialRow(
      account('4211', 'Lợi nhuận sau thuế chưa phân phối năm trước'),
      earnings,
      retainedEarnings,
    ),
    trialRow(overheads, {
      periodDebit: 36_000_000,
      periodCredit: 4_000_000,
      closingDebit: 32_000_000,
    }),
    trialRow(
      account('6423', 'Chi phí đồ dùng văn phòng'),
      { periodDebit: 4_000_000, periodCredit: 4_000_000 },
      overheads,
    ),
    trialRow(purchasedServices, { periodDebit: 32_000_000, closingDebit: 32_000_000 }, overheads),
  ],
  total: figures({
    openingDebit: 1_390_000_000,
    openingCredit: 1_390_000_000,
    periodDebit: 68_200_000,
    periodCredit: 68_200_000,
    closingDebit: 1_400_200_000,
    closingCredit: 1_400_200_000,
  }),
};

/** "Hiện tài khoản không có số" (UC 4.8, 2a): 138 has no figure in the period. */
export const trialBalanceWithZeroFixture: ITrialBalance = {
  ...trialBalanceFixture,
  rows: trialBalanceFixture.rows.flatMap((row) =>
    row.account.id === advances.id ? [trialRow(account('138', 'Phải thu khác'), {}), row] : [row],
  ),
};

const partyRow = (party: ILedgerParty, given: Partial<IBalanceFigures>): IPartyBalanceRow => ({
  party,
  payrollMasked: false,
  ...figures(given),
});

/** Design 4.8-02: "Số dư theo đối tượng" of 331 in 01/2027. */
export const partyBalancesFixture: IPartyBalances = {
  account: payables,
  range: january,
  rows: [
    partyRow(minhAn, {
      openingCredit: 120_000_000,
      periodDebit: 25_000_000,
      closingCredit: 95_000_000,
    }),
    partyRow(songHong, { periodCredit: 35_200_000, closingCredit: 35_200_000 }),
  ],
  total: figures({
    openingCredit: 120_000_000,
    periodDebit: 25_000_000,
    periodCredit: 35_200_000,
    closingCredit: 130_200_000,
  }),
};

const owed = { openingDebit: 230_000_000, closingDebit: 230_000_000 };
const prepaid = { openingCredit: 10_000_000, closingCredit: 10_000_000 };

/** QT-73: one customer owes, another paid ahead. The two sides are added up apart, never set off. */
export const dualSidedPartyBalancesFixture: IPartyBalances = {
  account: receivables,
  range: january,
  rows: [partyRow(hoaSen, owed), partyRow(saoMai, prepaid)],
  total: figures({ ...owed, ...prepaid }),
};

const advanced = { openingDebit: 10_000_000, closingDebit: 10_000_000 };

/** An account that keeps its balances by employee. */
export const employeePartyBalancesFixture: IPartyBalances = {
  account: advances,
  range: january,
  rows: [partyRow(borrower, advanced)],
  total: figures(advanced),
};

const taxPartyBalancesFixture: IPartyBalances = {
  account: vatPayable,
  range: january,
  rows: [partyRow(taxOffice, outputVat)],
  total: figures(outputVat),
};

const payroll = { periodCredit: 420_000_000, closingCredit: 420_000_000 };

/** QT-59 d: a reader who does not see pay gets one row for every employee of 3341. */
export const maskedPartyBalancesFixture: IPartyBalances = {
  account: wages,
  range: march,
  rows: [{ party: null, payrollMasked: true, ...figures(payroll) }],
  total: figures(payroll),
};

/** Every table the default handler of 5.3 knows. Any other account keeps no balance by party. */
export const partyBalancesFixtures: IPartyBalances[] = [
  partyBalancesFixture,
  dualSidedPartyBalancesFixture,
  employeePartyBalancesFixture,
  taxPartyBalancesFixture,
  maskedPartyBalancesFixture,
];

/** Design 4.8-03: an account 5.3 refuses with `ACCOUNT_NOT_PARTY_TRACKED`. */
export const untrackedAccountFixture: ILedgerAccount = purchasedServices;

/** Days 5.1 refuses with `LEDGER_RANGE_TOO_WIDE`: see `isTooWideLedgerQuery`. */
export const tooWideLedgerRangeFixture: ILedgerDayRange = { from: '2025-07-01', to: '2027-01-31' };

/** The first day of each period the fixtures know. */
const PERIOD_START: Partial<Record<string, string>> = {
  'ap-2025-07': '2025-07-01',
  'ap-2027-01': '2027-01-01',
  'ap-2027-03': '2027-03-01',
};

const MS_PER_DAY = 86_400_000;
const DAYS_PER_YEAR = 366;

/**
 * The fixtures never hold `LEDGER_LINES_MAX` lines, so the default handler of 5.1 takes days more
 * than a year apart for a ledger that would.
 */
export const isTooWideLedgerQuery = (query: URLSearchParams): boolean => {
  const days =
    (Date.parse(query.get('to') ?? '') - Date.parse(query.get('from') ?? '')) / MS_PER_DAY;
  return days > DAYS_PER_YEAR;
};

const matchesSearch = ({ entry: of, description }: ILedgerLine, text: string): boolean =>
  [of.entryNumber, of.documentNumber, description].some((value) =>
    value?.toLowerCase().includes(text),
  );

/**
 * What the default handler of 5.1 answers: the ledger of the account, the party and the fund source
 * asked for, the one that starts on the day asked for when there is one, in the version asked for.
 * `q` hides lines and leaves the balances and the totals alone. `null`: an account, or a party of
 * it, the fixtures do not know.
 */
export const findAccountLedgerFixture = (
  accountId: string,
  query: URLSearchParams,
): IAccountLedger | null => {
  const partyId = query.get('partnerId') ?? query.get('employeeId');
  const ofAccount = accountLedgerFixtures.filter(
    (ledger) =>
      ledger.account.id === accountId &&
      (ledger.party?.id ?? null) === partyId &&
      (ledger.fundSource?.id ?? null) === query.get('fundSourceId'),
  );
  const from = query.get('from') ?? PERIOD_START[query.get('fromPeriodId') ?? ''];
  const found = ofAccount.find(({ range }) => range.from === from) ?? ofAccount[0];
  if (!found) return null;
  const ledger = query.get('version') === EBooksVersion.Misa ? toMisaVersion(found) : found;
  const text = query.get('q')?.toLowerCase();
  return text
    ? { ...ledger, lines: ledger.lines.filter((each) => matchesSearch(each, text)) }
    : ledger;
};

/** "In" of a ledger: under the filters that are named, in a period still open. */
export const makeAccountLedgerPrint = (
  ledger: IAccountLedger,
  filters: Partial<IAccountLedgerPrint['filters']> = {},
): IAccountLedgerPrint => ({
  ...bookPrintHeadFixture,
  ledger,
  filters: {
    partner: null,
    employee: null,
    department: null,
    project: null,
    expenseItem: null,
    fundSource: ledger.fundSource,
    ...filters,
  },
  hasOpenPeriod: true,
});

/** "In" of the trial balance, of a period still open. */
export const makeTrialBalancePrint = (balance: ITrialBalance): ITrialBalancePrint => ({
  ...bookPrintHeadFixture,
  balance,
  hasOpenPeriod: true,
});

/** "In" of the balances by party, of a period still open. */
export const makePartyBalancesPrint = (balances: IPartyBalances): IPartyBalancesPrint => ({
  ...bookPrintHeadFixture,
  balances,
  hasOpenPeriod: true,
});

/** What the default handler of 5.2 answers, whatever the periods asked for. */
export const findTrialBalanceFixture = (query: URLSearchParams): ITrialBalance =>
  query.get('includeZero') === 'true' ? trialBalanceWithZeroFixture : trialBalanceFixture;

/** What the default handler of 5.3 answers; `null` for an account without balances by party. */
export const findPartyBalancesFixture = (query: URLSearchParams): IPartyBalances | null =>
  partyBalancesFixtures.find(({ account: of }) => of.id === query.get('accountId')) ?? null;

/** The code of an account of the trial balance, as a refusal mentions it. */
export const findLedgerAccountCode = (accountId: string | null): string | null =>
  trialBalanceFixture.rows.find((row) => row.account.id === accountId)?.account.code ?? null;

/** The names the server gives the three Excel files. They carry accents: see `composeFileHeader`. */
export const ledgerExportFileNameFixture = 'Sổ cái 331 (01-01-2027 đến 31-01-2027).xlsx';
export const trialBalanceExportFileNameFixture = 'Bảng cân đối số phát sinh 01-2027.xlsx';
export const partyBalancesExportFileNameFixture = 'Số dư theo đối tượng 331 01-2027.xlsx';

/** `Content-Disposition` of a file: a plain name, then the real one as RFC 5987 writes accents. */
export const composeFileHeader = (fileName: string): string =>
  `attachment; filename="export.xlsx"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
