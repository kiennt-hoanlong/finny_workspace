import { EJournalEntryStatus, EMisaExportBlockerCode, EMisaExportSheet } from '@finny/shared';
import { compareWithEarlier, EMisaChange } from './misa-export-comparison.rules';
import {
  composeFirstExportNos,
  IMisaEarlierRow,
  IMisaEntryLine,
  IMisaEntryState,
  IMisaExportAsk,
  IMisaPeriodEntry,
  planMisaExport,
} from './misa-export.rules';
import { EMisaRuleOutcome, TMisaRulePicker } from './misa-mapping.rules';

const { Posted, Reversed, Cancelled } = EJournalEntryStatus;
const { Main, Manual, CompareOnly } = EMisaExportSheet;

const lineOf = (
  lineNo: number,
  accountCode: string,
  side: { debit?: number; credit?: number },
  over: Partial<IMisaEntryLine> = {},
): IMisaEntryLine => ({
  lineNo,
  pairNo: null,
  debit: side.debit ?? 0,
  credit: side.credit ?? 0,
  accountId: accountCode,
  accountCode,
  partnerId: null,
  partnerCode: null,
  departmentId: null,
  expenseItemId: null,
  currencyCode: 'VND',
  description: null,
  ...over,
});

const stateOf = (seq: number, over: Partial<IMisaEntryState> = {}): IMisaEntryState => ({
  id: `e${seq}`,
  entryNumber: `BT-2027-0000${seq}`,
  entryNumberSeq: seq,
  postingDate: '2027-01-12',
  status: Posted,
  checksum: `c${seq}`,
  ...over,
});

const entryOf = (
  seq: number,
  lines: IMisaEntryLine[],
  over: Partial<IMisaPeriodEntry> = {},
): IMisaPeriodEntry => ({
  ...stateOf(seq),
  documentDate: '2027-01-10',
  description: 'Chi phí tư vấn tháng 1',
  lines,
  ...over,
});

/** Nợ 6427 30, Nợ 133 3 / Có 331 33. */
const consulting = (seq: number, over: Partial<IMisaPeriodEntry> = {}): IMisaPeriodEntry =>
  entryOf(
    seq,
    [
      lineOf(1, '6427', { debit: 30 }, { description: 'Phí tư vấn' }),
      lineOf(2, '133', { debit: 3 }, { description: 'Thuế GTGT' }),
      lineOf(3, '331', { credit: 33 }, { partnerId: 'p1', partnerCode: 'DT00150' }),
    ],
    over,
  );

/** Nợ 243 5 / Có 6427 5: MISA has no 243. */
const deferredTax = (seq: number): IMisaPeriodEntry =>
  entryOf(seq, [lineOf(1, '243', { debit: 5 }), lineOf(2, '6427', { credit: 5 })]);

/** 243 is not on MISA, 3386 waits for someone, 221 has no rule; the rest get an "M" in front. */
const pickRule: TMisaRulePicker = ({ accountId }) => {
  if (accountId === '243') return { outcome: EMisaRuleOutcome.Manual, ruleId: 'r243' };
  if (accountId === '3386') return { outcome: EMisaRuleOutcome.Unconfirmed };
  if (accountId === '221') return { outcome: EMisaRuleOutcome.Missing };
  return {
    outcome: EMisaRuleOutcome.Transfer,
    ruleId: `r${accountId}`,
    misaAccountCode: `M${accountId}`,
  };
};

const plan = (entries: IMisaPeriodEntry[], over: Partial<IMisaExportAsk> = {}) =>
  planMisaExport({ entries, onlyNew: false, firstExportNos: new Map(), pickRule, ...over });

describe('what an export to MISA holds (FIN-02 QT-89)', () => {
  it('gives a row for each debit against a credit, with the accounts of MISA', () => {
    const { main, blockers, entryCount, lineCount } = plan([consulting(1)]);
    expect(blockers).toEqual([]);
    expect({ entryCount, lineCount }).toEqual({ entryCount: 1, lineCount: 2 });
    const shared = {
      postingDate: '2027-01-12',
      documentDate: '2027-01-10',
      entryNumber: 'BT-2027-00001',
      entryDescription: 'Chi phí tư vấn tháng 1',
      creditAccountCode: 'M331',
      debitPartnerCode: null,
      creditPartnerCode: 'DT00150',
    };
    expect(main[0]?.rows).toEqual([
      { ...shared, description: 'Phí tư vấn', debitAccountCode: 'M6427', amount: 30 },
      { ...shared, description: 'Thuế GTGT', debitAccountCode: 'M133', amount: 3 },
    ]);
  });

  it('describes a row by the line that is its own, then by the entry', () => {
    const salary = entryOf(1, [
      lineOf(1, '334', { debit: 10 }, { description: 'Trả lương' }),
      lineOf(2, '112', { credit: 7 }, { description: 'Qua ngân hàng' }),
      lineOf(3, '111', { credit: 3 }),
    ]);
    const { main } = plan([
      salary,
      entryOf(2, [lineOf(1, '1', { debit: 1 }), lineOf(2, '2', { credit: 1 })]),
    ]);
    expect(main.flatMap(({ rows }) => rows.map(({ description }) => description))).toEqual([
      'Qua ngân hàng',
      'Trả lương',
      'Chi phí tư vấn tháng 1',
    ]);
  });

  it('sends the whole entry to the second sheet for one line MISA has no account for', () => {
    const result = plan([consulting(1), deferredTax(2)]);
    expect(result.main.map(({ entry }) => entry.id)).toEqual(['e1']);
    expect(result.manual.map(({ id }) => id)).toEqual(['e2']);
    // Two rows of the first entry, two lines of the second.
    expect({ entryCount: result.entryCount, lineCount: result.lineCount }).toEqual({
      entryCount: 2,
      lineCount: 4,
    });
    // The rule of 6427 is used by the first entry; of the second one, only that of 243 is.
    expect(result.ruleIds).toEqual(['r133', 'r243', 'r331', 'r6427']);
    expect(plan([deferredTax(2)]).ruleIds).toEqual(['r243']);
  });

  it('names an account once per reason, with the first day it has no rule on', () => {
    const late = entryOf(1, [lineOf(1, '3386', { debit: 1 }), lineOf(2, '221', { credit: 1 })], {
      postingDate: '2027-01-20',
    });
    const early = entryOf(2, [lineOf(1, '221', { debit: 1 }), lineOf(2, '243', { credit: 1 })], {
      postingDate: '2027-01-15',
    });
    expect(plan([late, early]).blockers).toEqual([
      {
        code: EMisaExportBlockerCode.AccountRuleMissing,
        accountCode: '221',
        postingDate: '2027-01-15',
      },
      {
        code: EMisaExportBlockerCode.AccountMappingUnconfirmed,
        accountCode: '3386',
        postingDate: null,
      },
    ]);
  });

  it('takes only the entries in no export yet when asked to', () => {
    const firstExportNos = new Map([['e1', 4]]);
    const entries = [consulting(1), consulting(2)];
    expect(plan(entries, { firstExportNos }).main.map((item) => item.firstExportNo)).toEqual([
      4,
      null,
    ]);
    expect(
      plan(entries, { firstExportNos, onlyNew: true }).main.map(({ entry }) => entry.id),
    ).toEqual(['e2']);
    // An entry left out is not looked at: its accounts block nothing.
    const blocked = entryOf(1, [lineOf(1, '221', { debit: 1 }), lineOf(2, '1', { credit: 1 })]);
    expect(plan([blocked, consulting(2)], { firstExportNos, onlyNew: true }).blockers).toEqual([]);
  });

  it.each([
    ['no entry in the books', [], EMisaExportBlockerCode.NoEntries],
    ['no new entry', [consulting(1)], EMisaExportBlockerCode.NothingNew],
  ])('has nothing to give for a period with %s', (_case, entries, code) => {
    expect(plan(entries, { onlyNew: true, firstExportNos: new Map([['e1', 1]]) })).toEqual({
      blockers: [{ code, accountCode: null, postingDate: null }],
      main: [],
      manual: [],
      ruleIds: [],
      entryCount: 0,
      lineCount: 0,
    });
  });
});

const JANUARY = 'january';

const rowOf = (seq: number, exportNo: number, over: Partial<IMisaEarlierRow> = {}) => ({
  journalEntryId: `e${seq}`,
  exportNo,
  periodId: JANUARY,
  sheet: Main,
  checksumAtExport: `c${seq}`,
  statusAtExport: Posted,
  ...over,
});

describe('the first export of an entry (QT-89 j)', () => {
  it('is the lowest number that gave its data, in any period', () => {
    const rows = [
      rowOf(1, 5),
      rowOf(1, 3, { periodId: 'february', sheet: Manual }),
      rowOf(1, 2, { sheet: CompareOnly }),
      rowOf(2, 4, { sheet: CompareOnly }),
    ];
    expect([...composeFirstExportNos(rows)]).toEqual([['e1', 3]]);
  });
});

describe('the sheet "Thay đổi so với lần xuất trước" (QT-89 j, m)', () => {
  const compare = (
    current: IMisaEntryState[],
    earlier: IMisaEarlierRow[],
    gone: IMisaEntryState[] = [],
  ) =>
    compareWithEarlier({ periodId: JANUARY, current, gone, earlier })?.map(({ entry, change }) => [
      entry.id,
      change,
    ]) ?? null;

  it('is not there for a period never exported, even when an entry came from another one', () => {
    expect(compare([stateOf(1)], [])).toBeNull();
    expect(compare([stateOf(1)], [rowOf(1, 1, { periodId: 'february' })])).toBeNull();
  });

  it('lists what is new, amended and reversed, in the order of the books', () => {
    expect(
      compare(
        [
          stateOf(4),
          stateOf(3, { status: Reversed }),
          stateOf(2, { checksum: 'amended' }),
          stateOf(1),
        ],
        [rowOf(1, 1), rowOf(2, 1), rowOf(3, 1)],
      ),
    ).toEqual([
      ['e2', EMisaChange.Amended],
      ['e3', EMisaChange.Reversed],
      ['e4', EMisaChange.Added],
    ]);
  });

  it('compares with the last export that gave the entry, not one that only listed it', () => {
    const amended = stateOf(1, { checksum: 'c1b' });
    const listed = rowOf(1, 2, { sheet: CompareOnly, checksumAtExport: 'c1b' });
    expect(compare([amended], [rowOf(1, 1), listed])).toEqual([['e1', EMisaChange.Amended]]);
    expect(
      compare([amended], [rowOf(1, 1), listed, rowOf(1, 3, { checksumAtExport: 'c1b' })]),
    ).toEqual([]);
  });

  it('lists an entry amended, then reversed, as amended; reversed before, as nothing', () => {
    const reversed = stateOf(1, { status: Reversed });
    expect(compare([{ ...reversed, checksum: 'c1b' }], [rowOf(1, 1)])).toEqual([
      ['e1', EMisaChange.Amended],
    ]);
    expect(compare([reversed], [rowOf(1, 1, { statusAtExport: Reversed })])).toEqual([]);
  });

  it('lists a cancelled entry once', () => {
    const cancelled = stateOf(1, { status: Cancelled });
    const listed = rowOf(1, 2, { sheet: CompareOnly, statusAtExport: Cancelled });
    expect(compare([], [rowOf(1, 1)], [cancelled])).toEqual([['e1', EMisaChange.Cancelled]]);
    expect(compare([], [rowOf(1, 1), listed], [cancelled])).toEqual([]);
  });

  it('lists an entry moved to another period where it was, once, as amended (M-14)', () => {
    const moved = stateOf(1, { postingDate: '2027-02-03', checksum: 'c1b' });
    const inFebruary = rowOf(1, 2, { periodId: 'february', checksumAtExport: 'c1b' });
    const listed = rowOf(1, 3, { sheet: CompareOnly, checksumAtExport: 'c1b' });
    expect(compare([], [rowOf(1, 1), inFebruary], [moved])).toEqual([['e1', EMisaChange.Amended]]);
    expect(compare([], [rowOf(1, 1), inFebruary, listed], [moved])).toEqual([]);
  });

  it('lists an entry that came from another period as amended, not as new', () => {
    const came = stateOf(1, { checksum: 'c1b' });
    const fromFebruary = rowOf(1, 1, { periodId: 'february' });
    expect(compare([came], [fromFebruary, rowOf(2, 2)])).toEqual([['e1', EMisaChange.Amended]]);
  });
});
