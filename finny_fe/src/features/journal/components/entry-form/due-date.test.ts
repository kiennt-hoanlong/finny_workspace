import { EAccountDueDateSource, EJournalEntryInputMode } from '@finny/shared';

import { EMPTY_ENTRY_LINE, EMPTY_ENTRY_PAIR } from '../../form-schemas';
import {
  fillInDueDates,
  getDueDateBasis,
  listTermPartners,
  listUnsureRows,
  noteTypedDueDate,
} from './due-date';

import type { ICodedRef } from '@finny/shared';

import type { TEntryLineFormValues } from '../../form-schemas';
import type { TDueDateSourceOf } from './due-date';

const PAYABLE = { id: 'a-331', code: '331', name: 'Phải trả người bán' };
const RECEIVABLE = { id: 'a-1311', code: '1311', name: 'Phải thu khách hàng' };
const RENT = { id: 'a-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' };
/** Its due date is typed by hand: no days of credit apply. */
const OTHER_PAYABLE = { id: 'a-3388', code: '3388', name: 'Phải trả khác' };
const SONG_HONG = { id: 'p-1', code: 'DT001', name: 'Công ty Sông Hồng' };
const MINH_AN = { id: 'p-2', code: 'DT002', name: 'Công ty Minh An' };
const TERMS = [
  {
    partnerId: SONG_HONG.id,
    receivableCreditDays: 15,
    payableCreditDays: 45,
    defaultAccountId: null,
  },
  {
    partnerId: MINH_AN.id,
    receivableCreditDays: null,
    payableCreditDays: 7,
    defaultAccountId: null,
  },
];
const DAY = '2027-01-12';

const SOURCES = new Map<string, EAccountDueDateSource | null>([
  [PAYABLE.id, EAccountDueDateSource.PaymentTermPayable],
  [RECEIVABLE.id, EAccountDueDateSource.PaymentTermReceivable],
  [OTHER_PAYABLE.id, EAccountDueDateSource.PaymentTermManual],
  [RENT.id, null],
]);
const sourceOf: TDueDateSourceOf = (id) => (id === null ? null : (SOURCES.get(id) ?? null));
/** While the chart is not read. */
const unread: TDueDateSourceOf = (id) => (id === null ? null : undefined);

const makeLine = (patch: Partial<TEntryLineFormValues>): TEntryLineFormValues => ({
  ...EMPTY_ENTRY_LINE,
  account: PAYABLE,
  partner: SONG_HONG,
  ...patch,
});

/** A line of 331 of Sông Hồng saved, or typed, on `DAY` with this due date. */
const makeDatedLine = (dueDate: string | null, patch: Partial<TEntryLineFormValues> = {}) =>
  makeLine({ dueDate, dueDateBasis: getDueDateBasis(makeLine({}), PAYABLE, DAY), ...patch });

const makeRows = (lines: TEntryLineFormValues[], documentDate: string | null = DAY) => ({
  documentDate,
  lines,
  pairs: [EMPTY_ENTRY_PAIR],
});

const getDueDates = (lines: TEntryLineFormValues[], documentDate?: string | null, terms = TERMS) =>
  fillInDueDates(makeRows(lines, documentDate), { sourceOf, terms }).lines.map(
    ({ dueDate }) => dueDate,
  );

describe('fillInDueDates (UC 4.2, field 16)', () => {
  it('fills in the document date plus the days of credit of the side the account is on', () => {
    expect(getDueDates([makeLine({}), makeLine({ account: RECEIVABLE })])).toEqual([
      '2027-02-26',
      '2027-01-27',
    ]);
  });

  it('leaves blank what has no term, no partner, no document date, or another account', () => {
    expect(
      getDueDates([
        makeLine({ account: RECEIVABLE, partner: MINH_AN }),
        makeLine({ partner: null }),
        makeLine({ account: RENT }),
        makeLine({ account: OTHER_PAYABLE }),
        makeLine({ account: null }),
      ]),
    ).toEqual([null, null, null, null, null]);
    expect(getDueDates([makeLine({})], null)).toEqual([null]);
  });

  it('works out again a due date nobody typed: another day, partner or account', () => {
    const filledIn = '2027-02-26';

    expect(getDueDates([makeDatedLine(filledIn)], '2027-01-20')).toEqual(['2027-03-06']);
    expect(
      getDueDates([
        makeDatedLine(filledIn, { partner: MINH_AN }),
        makeDatedLine(filledIn, { account: RECEIVABLE }),
        makeDatedLine(filledIn, { partner: null }),
      ]),
    ).toEqual(['2027-01-19', '2027-01-27', null]);
  });

  it.each([
    ['typed by hand', '2027-04-30'],
    ['emptied by hand', null],
  ])('keeps one %s when the day, the partner or the account changes', (_case, typed) => {
    expect(getDueDates([makeDatedLine(typed)], '2027-01-20')).toEqual([typed]);
    expect(
      getDueDates([
        makeDatedLine(typed, { partner: MINH_AN }),
        makeDatedLine(typed, { account: RECEIVABLE }),
        makeDatedLine(typed, { account: OTHER_PAYABLE }),
      ]),
    ).toEqual([typed, typed, typed]);
  });

  it('keeps what a line was saved with: other days of credit are for the lines drafted later', () => {
    expect(getDueDates([makeDatedLine('2027-02-11'), makeDatedLine(null)])).toEqual([
      '2027-02-11',
      null,
    ]);
  });

  it('goes by where FIN-02 says it comes from, not by the number of the account', () => {
    const paid = { ...OTHER_PAYABLE, id: 'a-3389', code: '3389' };
    SOURCES.set(paid.id, EAccountDueDateSource.PaymentTermPayable);

    expect(getDueDates([makeLine({ account: paid })])).toEqual(['2027-02-26']);
  });

  it('takes nothing away while the chart is not read', () => {
    const rows = makeRows([makeLine({}), makeDatedLine('2027-02-26')], '2027-01-20');
    const facts = { sourceOf: unread, terms: TERMS };

    expect(fillInDueDates(rows, facts).lines.map(({ dueDate }) => dueDate)).toEqual([
      null,
      '2027-02-26',
    ]);
  });

  it('takes nothing away while the days of credit are not known', () => {
    const lines = [makeLine({}), makeDatedLine('2027-02-26'), makeDatedLine('2027-04-30')];

    expect(getDueDates(lines, '2027-01-20', [])).toEqual([null, '2027-02-26', '2027-04-30']);
  });

  it('does the same for each side of a pair', () => {
    const side = { ...EMPTY_ENTRY_PAIR.debit, partner: SONG_HONG };
    const pair = {
      ...EMPTY_ENTRY_PAIR,
      debitAccount: RECEIVABLE,
      creditAccount: PAYABLE,
      debit: side,
      credit: side,
    };

    const rows = { ...makeRows([]), pairs: [pair] };
    const [filled] = fillInDueDates(rows, { sourceOf, terms: TERMS }).pairs;

    expect(filled?.debit.dueDate).toBe('2027-01-27');
    expect(filled?.credit.dueDate).toBe('2027-02-26');
  });
});

describe('listTermPartners', () => {
  const list = (lines: TEntryLineFormValues[], documentDate?: string) =>
    listTermPartners(makeRows(lines, documentDate), sourceOf);

  it('names each partner the due dates wait for once, in one order', () => {
    const lines = [makeLine({ partner: MINH_AN }), makeLine({}), makeLine({ account: RECEIVABLE })];

    expect(list(lines)).toEqual(['p-1', 'p-2']);
    expect(list(lines.toReversed())).toEqual(['p-1', 'p-2']);
  });

  it('names none for a row that takes no days of credit, or still is what it was saved with', () => {
    expect(
      list([makeLine({ account: RENT }), makeLine({ partner: null }), makeDatedLine('2027-02-26')]),
    ).toEqual([]);
  });

  it('names, once a dated row changes, its partner and the one it was dated for', () => {
    expect(list([makeDatedLine('2027-02-26')], '2027-01-20')).toEqual(['p-1']);
    expect(list([makeDatedLine('2027-02-26', { partner: MINH_AN })])).toEqual(['p-1', 'p-2']);
    expect(list([makeDatedLine('2027-02-26', { account: RENT })])).toEqual(['p-1']);
  });

  it('names those of any account until the chart is read', () => {
    const lines = [makeLine({ account: RENT }), makeLine({ account: null, partner: MINH_AN })];

    expect(listTermPartners(makeRows(lines), unread)).toEqual(['p-1']);
  });

  it('names those of both sides of a pair', () => {
    const makeSide = (partner: ICodedRef) => ({ ...EMPTY_ENTRY_PAIR.debit, partner });
    const pair = {
      ...EMPTY_ENTRY_PAIR,
      debitAccount: RECEIVABLE,
      creditAccount: PAYABLE,
      debit: makeSide(MINH_AN),
      credit: makeSide(SONG_HONG),
    };

    expect(listTermPartners({ ...makeRows([]), pairs: [pair] }, sourceOf)).toEqual(['p-1', 'p-2']);
  });
});

describe('listUnsureRows', () => {
  const LINE = EJournalEntryInputMode.Line;
  const changed = makeDatedLine('2027-02-26', { partner: MINH_AN });
  const list = (lines: TEntryLineFormValues[], terms = TERMS) =>
    listUnsureRows({ ...makeRows(lines), inputMode: LINE }, { sourceOf, terms });

  it('names a changed row while the days of credit it was dated with are not known', () => {
    expect(list([makeLine({}), changed], [])).toEqual([1]);
    expect(list([makeLine({}), changed], TERMS.slice(1))).toEqual([1]);
    expect(list([makeLine({}), changed], TERMS.slice(0, 1))).toEqual([]);
  });

  it('names every row that may have a payment term, until the chart is read', () => {
    const ofNobody = getDueDateBasis({ partner: null }, PAYABLE, DAY);
    const rows = [
      changed,
      // Filled in by nobody yet: a row just typed, or copied.
      makeLine({}),
      makeDatedLine(null, { partner: MINH_AN }),
      makeDatedLine(null, { dueDateBasis: ofNobody }),
      // Known all the same: typed before the row had a partner, none to be dated for, as it was.
      makeDatedLine('2027-04-30', { dueDateBasis: ofNobody }),
      makeLine({ partner: null }),
      makeDatedLine('2027-02-26'),
    ];
    const facts = { sourceOf: unread, terms: TERMS };

    expect(listUnsureRows({ ...makeRows(rows), inputMode: LINE }, facts)).toEqual([0, 1, 2, 3]);
  });

  it('names none that is as it was dated, has no due date, or never had a term', () => {
    const typed = makeDatedLine('2027-04-30');
    const ofRent = getDueDateBasis(makeLine({}), RENT, DAY);

    expect(
      list(
        [
          typed,
          makeDatedLine(null, { partner: MINH_AN }),
          makeDatedLine('2027-04-30', { dueDateBasis: ofRent }),
        ],
        [],
      ),
    ).toEqual([]);
  });

  it('names a pair once, and only the rows of the way chosen', () => {
    const { dueDate, dueDateBasis, partner } = changed;
    const side = { ...EMPTY_ENTRY_PAIR.debit, dueDate, dueDateBasis, partner };
    const pair = {
      ...EMPTY_ENTRY_PAIR,
      debitAccount: PAYABLE,
      creditAccount: PAYABLE,
      debit: side,
      credit: side,
    };
    const rows = { ...makeRows([changed]), pairs: [EMPTY_ENTRY_PAIR, EMPTY_ENTRY_PAIR, pair] };

    const facts = { sourceOf, terms: [] };

    expect(listUnsureRows({ ...rows, inputMode: EJournalEntryInputMode.Pair }, facts)).toEqual([2]);
    expect(listUnsureRows({ ...rows, inputMode: LINE }, facts)).toEqual([0]);
  });
});

describe('noteTypedDueDate', () => {
  const basis = getDueDateBasis(makeLine({}), PAYABLE, DAY);

  it('keeps beside a due date typed, or emptied, what the row held then', () => {
    const line = makeLine({ dueDate: '2027-04-30' });

    expect(noteTypedDueDate(line, { dueDate: '2027-04-30' }, basis).dueDateBasis).toEqual(basis);
    expect(noteTypedDueDate(line, { dueDate: null }, basis).dueDateBasis).toEqual(basis);
  });

  it('leaves alone a row whose due date is not what changes, and a whole row put in place', () => {
    const line = makeLine({});

    expect(noteTypedDueDate(line, { partner: MINH_AN }, basis)).toBe(line);
    expect(noteTypedDueDate(line, line, basis)).toBe(line);
  });
});
