import { EEntryImportMarkCode, EExchangeRateType, EJournalEntryInputMode } from '@finny/shared';
import {
  IMPORT_CATALOGUES,
  importChoices,
  importRows,
  TImportCells,
} from '../../testing/entry-import.fixtures';
import { indexEntryImportChoices } from './entry-import-account.rules';
import { checkEntryImportRows, IEntryImportEntry } from './entry-import-document.rules';
import {
  composeImportDraft,
  composeImportMerge,
  IEntryImportTargetLine,
  keepMarks,
} from './entry-import-draft.rules';

const { Pair, Line } = EJournalEntryInputMode;
const M = EEntryImportMarkCode;

const entryOf = (...rows: TImportCells[]): IEntryImportEntry => {
  const [entry] = checkEntryImportRows(
    importRows(...rows),
    IMPORT_CATALOGUES,
    indexEntryImportChoices(importChoices()),
  ).flatMap(({ entries }) => entries);
  if (entry === undefined) throw new Error('the rows make no entry');
  return entry;
};

/** 100 USD paid out of VCB-USD at 25,400. */
const DOLLARS: TImportCells = {
  misaCreditAccount: '1122',
  creditFundSource: 'VCB-USD',
  currency: 'USD',
  foreignAmount: 100,
  amount: 2_540_000,
};

describe('entry import: the draft made of an entry', () => {
  it('has a pair of lines for each row, in the order of the file', () => {
    const draft = composeImportDraft(
      entryOf({}, { misaDebitAccount: '3388', amount: 500_000, description: 'Phí chuyển tiền' }),
    );
    expect(draft).toMatchObject({ inputMode: Pair, marks: [] });
    expect(draft.totalAmount.toNumber()).toBe(20_500_000);
    expect(
      draft.lines.map(({ accountCode, columns, contraAccountText }) => [
        columns.lineNo,
        columns.pairNo,
        accountCode,
        columns.debit,
        columns.credit,
        contraAccountText,
        columns.entryImportRow,
      ]),
    ).toEqual([
      [1, 1, '331', 20_000_000, 0, '1121', 2],
      [2, 1, '1121', 0, 20_000_000, '331', 2],
      [3, 2, '3388', 500_000, 0, '1121', 3],
      [4, 2, '1121', 0, 500_000, '3388', 3],
    ]);
  });

  it('fills the boxes of a line from its side of the row', () => {
    const [debit, credit] = composeImportDraft(entryOf({ dueDate: '04/08/2025' })).lines;
    expect(debit?.columns).toEqual({
      accountId: 'acc-331',
      debit: 20_000_000,
      credit: 0,
      partnerId: 'id-DT00125',
      employeeId: null,
      departmentId: null,
      expenseItemId: null,
      fundSourceId: null,
      foreignAmount: null,
      lineExchangeRate: null,
      rateType: null,
      description: 'Trả tiền hàng tháng 7',
      dueDate: '2025-08-04',
      entryImportRow: 2,
      misaAccountCode: '331',
      lineNo: 1,
      pairNo: 1,
    });
    expect(credit?.columns).toMatchObject({ fundSourceId: 'id-VCB-MD', dueDate: null });
  });

  it('is typed line by line in a foreign currency, whose rate is worked out of both amounts', () => {
    const { inputMode, lines } = composeImportDraft(entryOf(DOLLARS));
    expect(inputMode).toBe(Line);
    expect(lines.map(({ columns }) => columns)).toMatchObject([
      { pairNo: null, foreignAmount: '100', lineExchangeRate: '25400.000000' },
      { pairNo: null, foreignAmount: '100', rateType: EExchangeRateType.Actual },
    ]);
    // Without pairs, every account of the other side is a contra account.
    expect(lines.map(({ contraAccountText }) => contraAccountText)).toEqual(['1122', '331']);
  });

  it.each([
    ['names a currency not in use', { ...DOLLARS, currency: 'XYZ' }],
    ['is on foreign cash, and says no currency', { ...DOLLARS, currency: null }],
    ['is on foreign cash, and says dong', { ...DOLLARS, currency: 'VND' }],
  ])('is typed line by line in dong when it %s (2p)', (_, cells) => {
    const { inputMode, lines } = composeImportDraft(entryOf(cells));
    expect(inputMode).toBe(Line);
    expect(lines.map(({ columns }) => columns.foreignAmount)).toEqual([null, null]);
  });

  it('keeps the marks the draft does not tell by itself', () => {
    const { marks, lines } = composeImportDraft(
      entryOf({ documentNumber: null, voucherType: 'Phiếu xuất', debitParty: 'DT00999' }),
    );
    expect(marks).toEqual([{ code: M.VoucherTypeUnusable, params: { name: 'Phiếu xuất' } }]);
    expect(lines.map((line) => line.marks)).toEqual([
      [{ code: M.PartyUnusable, params: { partyCode: 'DT00999' } }],
      [],
    ]);
  });

  it('leaves out the marks of an empty box', () => {
    expect(
      keepMarks([
        { code: M.PartyMissing, params: { accountCode: '331', side: 'DEBIT' } },
        { code: M.DueDateInvalid, params: {} },
      ]),
    ).toEqual([{ code: M.DueDateInvalid, params: {} }]);
  });
});

describe('entry import: rows added to a draft that is there (2k)', () => {
  const line = (
    lineNo: number,
    accountCode: string,
    [debit, credit]: [number, number],
    over: Partial<IEntryImportTargetLine> = {},
  ): IEntryImportTargetLine => ({
    id: `line-${lineNo}`,
    lineNo,
    pairNo: null,
    accountCode,
    debit,
    credit,
    contraAccountText: '',
    ...over,
  });

  const merge = (
    cells: TImportCells,
    target: Partial<Parameters<typeof composeImportMerge>[1]> = {},
  ) =>
    composeImportMerge(entryOf(cells).rows, {
      documentDate: '2025-07-05',
      inputMode: Pair,
      lines: [
        line(1, '6421', [300_000, 0], { pairNo: 1, contraAccountText: '1111' }),
        line(2, '1111', [0, 300_000], { pairNo: 1, contraAccountText: '6421' }),
      ],
      ...target,
    });

  it('go after its lines as pairs of their own, which change nothing of the others', () => {
    const { added, changed, totalAmount } = merge({});
    expect(added.map(({ columns }) => [columns.lineNo, columns.pairNo])).toEqual([
      [3, 2],
      [4, 2],
    ]);
    expect(added.map(({ contraAccountText }) => contraAccountText)).toEqual(['1121', '331']);
    expect(changed).toEqual([]);
    expect(totalAmount.toNumber()).toBe(20_300_000);
  });

  it('are contra accounts of its lines when it has no pairs', () => {
    const { added, changed } = merge(
      {},
      {
        inputMode: Line,
        lines: [
          line(1, '6421', [300_000, 0], { contraAccountText: '1111' }),
          line(4, '1111', [0, 300_000], { contraAccountText: '6421' }),
        ],
      },
    );
    expect(added.map(({ columns }) => [columns.lineNo, columns.pairNo])).toEqual([
      [5, null],
      [6, null],
    ]);
    expect(added.map(({ contraAccountText }) => contraAccountText)).toEqual([
      '1111, 1121',
      '331, 6421',
    ]);
    expect(changed).toEqual([
      { id: 'line-1', contraAccountText: '1111, 1121' },
      { id: 'line-4', contraAccountText: '331, 6421' },
    ]);
  });

  it('lose a due date before the document of the draft, and are marked for it', () => {
    const cells = { dueDate: '20/07/2025' };
    expect(merge(cells).added[0]).toMatchObject({ columns: { dueDate: '2025-07-20' }, marks: [] });
    expect(merge(cells, { documentDate: '2025-07-31' }).added[0]).toMatchObject({
      columns: { dueDate: null },
      marks: [
        {
          code: M.DueDateBeforeDocumentDate,
          params: { dueDate: '2025-07-20', documentDate: '2025-07-31' },
        },
      ],
    });
    expect(merge(cells, { documentDate: null }).added[0]).toMatchObject({
      columns: { dueDate: '2025-07-20' },
    });
  });
});
