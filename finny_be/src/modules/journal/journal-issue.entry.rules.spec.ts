import {
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalIssue,
  JOURNAL_AMOUNT_MAX,
} from '@finny/shared';
import { findEntryIssues, IEntryIssueCheck } from './journal-issue.entry.rules';
import type { IPostingPeriod, IPostingVoucherType } from './ledger-catalog.service';

const { Error: ERROR, Warning: WARNING } = EJournalIssueSeverity;

type TEntry = IEntryIssueCheck['entry'];
type TLine = TEntry['lines'][number];

const debit = (amount: number, pairNo: number | null = null): TLine => ({
  pairNo,
  debit: amount,
  credit: 0,
});

const credit = (amount: number, pairNo: number | null = null): TLine => ({
  pairNo,
  debit: 0,
  credit: amount,
});

const PERIOD: IPostingPeriod = {
  id: 'period-7',
  startDate: '2026-07-01',
  endDate: '2026-07-31',
  isOpen: true,
  fiscalYear: {
    id: 'year-2026',
    year: 2026,
    endDate: '2026-12-31',
    isOpen: true,
    statementsIssuedOn: null,
  },
};

const VOUCHER_TYPE: IPostingVoucherType = {
  id: 'type-pc',
  code: 'PC',
  name: 'Phiếu chi',
  isActive: true,
  attachmentRules: [],
};

const ENTRY: TEntry = {
  postingDate: '2026-07-15',
  documentDate: '2026-07-14',
  documentTypeId: 'type-pc',
  documentNumberSource: EDocumentNumberSource.System,
  documentNumber: null,
  currencyCode: 'VND',
  inputMode: EJournalEntryInputMode.Line,
  lines: [debit(500_000), credit(500_000)],
};

const find = (
  entry: Partial<TEntry> = {},
  facts: Partial<Omit<IEntryIssueCheck, 'entry'>> = {},
): IJournalIssue[] =>
  findEntryIssues({
    entry: { ...ENTRY, ...entry },
    period: { period: PERIOD, issue: null },
    firstPeriodStart: '2026-01-01',
    voucherType: VOUCHER_TYPE,
    isCurrencyActive: true,
    isReversal: false,
    ...facts,
  });

it('finds nothing wrong with a balanced entry of two lines in an open period', () => {
  expect(find()).toEqual([]);
});

describe('the period of the posting date (QT-01, QT-02; UC 4.2 exceptions 9b, 9c)', () => {
  const place = { severity: ERROR, field: 'postingDate' };

  it('refuses a locked period, and names it', () => {
    const period = { period: { ...PERIOD, isOpen: false }, issue: null };

    expect(find({}, { period })).toEqual([
      { ...place, code: EJournalIssueCode.PeriodNotOpen, params: { period: '2026-07' } },
    ]);
  });

  it('reads the lock of the period only, not the state of its year', () => {
    const fiscalYear = { ...PERIOD.fiscalYear, isOpen: false };

    expect(find({}, { period: { period: { ...PERIOD, fiscalYear }, issue: null } })).toEqual([]);
  });

  it('refuses a date no period has been opened for', () => {
    const period = { period: null, issue: EJournalIssueCode.PeriodNotFound };

    expect(find({ postingDate: '2028-01-05' }, { period })).toEqual([
      { ...place, code: EJournalIssueCode.PeriodNotFound, params: { date: '2028-01-05' } },
    ]);
  });

  it('refuses a date before the first period, and names that period', () => {
    const period = { period: null, issue: EJournalIssueCode.PeriodBeforeFirst };

    expect(find({ postingDate: '2026-03-31' }, { period, firstPeriodStart: '2026-07-01' })).toEqual(
      [
        {
          ...place,
          code: EJournalIssueCode.PeriodBeforeFirst,
          params: { date: '2026-03-31', firstPeriod: '2026-07' },
        },
      ],
    );
  });
});

describe('the two sides of an entry (QT-03, UC 4.2 exception 9d)', () => {
  it('refuses a difference of one dong', () => {
    expect(find({ lines: [debit(500_000), credit(499_999)] })).toEqual([
      { code: EJournalIssueCode.EntryUnbalanced, severity: ERROR, params: { difference: 1 } },
    ]);
  });

  it('gives the difference without a sign', () => {
    const [issue] = find({ lines: [debit(100), credit(350)] });

    expect(issue?.params).toEqual({ difference: 250 });
  });

  it('adds up several lines a side', () => {
    expect(find({ lines: [debit(300), debit(200), credit(450), credit(50)] })).toEqual([]);
  });

  it('still sees one dong in a total past what a number holds', () => {
    const debits = Array.from({ length: 10 }, () => debit(JOURNAL_AMOUNT_MAX));
    const credits = Array.from({ length: 9 }, () => credit(JOURNAL_AMOUNT_MAX));

    expect(find({ lines: [...debits, ...credits, credit(JOURNAL_AMOUNT_MAX)] })).toEqual([]);
    expect(find({ lines: [...debits, ...credits, credit(JOURNAL_AMOUNT_MAX - 1)] })).toEqual([
      { code: EJournalIssueCode.EntryUnbalanced, severity: ERROR, params: { difference: 1 } },
    ]);
  });
});

describe('the number of lines (QT-04)', () => {
  const tooFew = { code: EJournalIssueCode.EntryTooFewLines, severity: ERROR };

  it('refuses an entry without lines', () => {
    expect(find({ lines: [] })).toEqual([tooFew]);
  });

  it('refuses an entry of one line, which cannot balance either', () => {
    expect(find({ lines: [debit(500_000)] }).map(({ code }) => code)).toEqual([
      EJournalIssueCode.EntryUnbalanced,
      EJournalIssueCode.EntryTooFewLines,
    ]);
  });
});

describe('the pairs of an entry (UC 4.2 step 4)', () => {
  const { Pair, Line } = EJournalEntryInputMode;
  const broken = (lineNo: number, pairNo?: number): IJournalIssue => ({
    code: EJournalIssueCode.PairInvalid,
    severity: ERROR,
    lineNo,
    ...(pairNo === undefined ? {} : { pairNo }),
  });

  it('takes pairs of one debit and one credit of the same amount', () => {
    const lines = [debit(300, 1), credit(300, 1), credit(200, 2), debit(200, 2)];

    expect(find({ inputMode: Pair, lines })).toEqual([]);
  });

  it('refuses a line that is in no pair', () => {
    const lines = [debit(300, 1), credit(300, 1), debit(200), credit(200)];

    expect(find({ inputMode: Pair, lines })).toEqual([broken(3), broken(4)]);
  });

  it.each<[string, TLine[], IJournalIssue[]]>([
    ['of three lines', [debit(300, 1), credit(200, 1), credit(100, 1)], [broken(1, 1)]],
    ['of one line', [debit(300, 1), credit(300, 2)], [broken(1, 1), broken(2, 2)]],
    [
      'of one side',
      [debit(300, 1), debit(300, 1), credit(300, 2), credit(300, 2)],
      [broken(1, 1), broken(3, 2)],
    ],
    [
      'of two amounts',
      [debit(300, 1), credit(200, 1), debit(200, 2), credit(300, 2)],
      [broken(1, 1), broken(3, 2)],
    ],
  ])('refuses a pair %s, at its first line', (_, lines, expected) => {
    expect(find({ inputMode: Pair, lines })).toEqual(expected);
  });

  it('refuses a pair number on an entry typed line by line', () => {
    expect(find({ inputMode: Line, lines: [debit(300, 1), credit(300)] })).toEqual([broken(1, 1)]);
  });
});

describe('the document of an entry (QT-09, UC 4.4 exception 5a)', () => {
  const { Manual, System } = EDocumentNumberSource;
  const missing = (fields: string[], severity: EJournalIssueSeverity = WARNING): IJournalIssue => ({
    code: EJournalIssueCode.DocumentInfoMissing,
    severity,
    params: { missing: fields },
  });

  it('lists the type, the number and the date a draft still lacks (UC 4.2 step 9)', () => {
    const entry = {
      documentTypeId: null,
      documentNumberSource: Manual,
      documentNumber: null,
      documentDate: null,
    };

    expect(find(entry, { voucherType: null })).toEqual([
      missing(['documentTypeId', 'documentNumber', 'documentDate']),
    ]);
  });

  it('waits for the number the system gives at posting', () => {
    expect(find({ documentNumberSource: System, documentNumber: null })).toEqual([]);
  });

  it.each([null, '', '  '])('asks for the number the user gives, when it is %j', (number) => {
    expect(find({ documentNumberSource: Manual, documentNumber: number })).toEqual([
      missing(['documentNumber']),
    ]);
  });

  it('takes a number the user gives', () => {
    expect(find({ documentNumberSource: Manual, documentNumber: 'PC-0007' })).toEqual([]);
  });
});

describe('the type and the currency still in use (UC 4.2, 4e)', () => {
  const inactive = (field: string, reference: string | null): IJournalIssue => ({
    code: EJournalIssueCode.EntryReferenceInactive,
    severity: ERROR,
    field,
    params: { reference },
  });
  const stopped = { voucherType: { ...VOUCHER_TYPE, isActive: false }, isCurrencyActive: false };
  const saved = (isDraft: boolean, currencyCode = 'VND') => ({ isDraft, currencyCode });

  it('refuses a type out of use, and one that is not found', () => {
    const { voucherType } = stopped;

    expect(find({}, { voucherType })).toEqual([inactive('documentTypeId', 'PC')]);
    expect(find({}, { voucherType: null })).toEqual([inactive('documentTypeId', null)]);
  });

  it('refuses a currency out of use', () => {
    expect(find({ currencyCode: 'EUR' }, { isCurrencyActive: false })).toEqual([
      inactive('currencyCode', 'EUR'),
    ]);
  });

  it('asks a draft to choose again, and keeps them on an entry in the books', () => {
    expect(find({}, { ...stopped, saved: saved(true) })).toEqual([
      inactive('documentTypeId', 'PC'),
      inactive('currencyCode', 'VND'),
    ]);
    expect(find({}, { ...stopped, saved: saved(false) })).toEqual([]);
  });

  it('refuses a currency out of use picked for a posted entry', () => {
    expect(find({ currencyCode: 'EUR' }, { isCurrencyActive: false, saved: saved(false) })).toEqual(
      [inactive('currencyCode', 'EUR')],
    );
  });

  it('does not ask a reversal, which takes those of its original', () => {
    expect(find({}, { ...stopped, isReversal: true })).toEqual([]);
  });
});
