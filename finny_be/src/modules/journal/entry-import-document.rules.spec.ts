import {
  EEntryImportFaultCode,
  EEntryImportMarkCode,
  EEntryImportReminderCode,
  EEntrySide,
  IEntryImportChoices,
} from '@finny/shared';
import {
  IMPORT_CATALOGUES,
  importChoices,
  importRows,
  TImportCells,
} from '../../testing/entry-import.fixtures';
import { indexEntryImportChoices } from './entry-import-account.rules';
import { checkEntryImportRows, IEntryImportEntry } from './entry-import-document.rules';

const FAULT = EEntryImportFaultCode;
const MARK = EEntryImportMarkCode;
const REMINDER = EEntryImportReminderCode;

const check = (rows: TImportCells[], choices: Partial<IEntryImportChoices> = {}) =>
  checkEntryImportRows(
    importRows(...rows),
    IMPORT_CATALOGUES,
    indexEntryImportChoices(importChoices(choices)),
  );

const rowNosOf = ({ rows }: Pick<IEntryImportEntry, 'rows'>) => rows.map(({ row }) => row.rowNo);

const receipt = (over: TImportCells = {}): TImportCells => ({
  documentDate: '10/07/2025',
  documentNumber: 'PT00001',
  voucherType: 'Phiếu thu',
  description: 'Thu tiền hóa đơn',
  misaDebitAccount: '1121',
  misaCreditAccount: '131',
  amount: 30_000_000,
  debitParty: null,
  creditParty: 'DT00140',
  debitFundSource: 'VCB-MD',
  creditFundSource: null,
  ...over,
});

const lineMarksOf = ({ rows }: IEntryImportEntry) =>
  rows.flatMap(({ row, lines }) =>
    lines.flatMap(({ marks }) => marks.map(({ code }) => [row.rowNo, code])),
  );

describe('entry import: the rows of a number make one entry', () => {
  it('makes the two drafts of the example: its own type, day and description each', () => {
    const second = receipt({ description: 'Thu hóa đơn thứ hai', amount: 5_000_000 });
    const [payment, receipts, ...none] = check([{}, receipt(), second]);
    expect(none).toEqual([]);
    expect(payment).toMatchObject({ documentNumber: 'PC00001', faults: [], openAsks: [] });
    expect(payment?.entries).toHaveLength(1);
    expect(receipts?.entries).toMatchObject([
      {
        rowNo: 3,
        documentNumber: 'PT00001',
        voucherType: { name: 'Phiếu thu' },
        documentDate: '2025-07-10',
        postingDate: '2025-07-10',
        currencyCode: 'VND',
        description: 'Thu tiền hóa đơn',
        marks: [],
      },
    ]);
    expect(receipts?.entries.map(rowNosOf)).toEqual([[3, 4]]);
  });

  it('gathers rows that do not follow each other, and tells numbers by every character', () => {
    const documents = check([{}, receipt(), {}, { documentNumber: 'pc00001' }]);
    expect(documents.map((document) => [document.documentNumber, rowNosOf(document)])).toEqual([
      ['PC00001', [2, 4]],
      ['PT00001', [3]],
      ['pc00001', [5]],
    ]);
  });

  it('gives an entry its posting date (S1)', () => {
    const [document] = check([{ documentDate: '30/12/2025', postingDate: '02/01/2026' }]);
    expect(document?.entries).toMatchObject([
      { documentDate: '2025-12-30', postingDate: '2026-01-02' },
    ]);
  });

  it('makes a document of each row without a number, each with its mark (2m)', () => {
    const blank = { documentNumber: null };
    const documents = check([blank, blank, { ...blank, amount: 0 }]);
    expect(documents.map(({ faults }) => faults.length)).toEqual([0, 0, 1]);
    expect(documents.flatMap(({ entries }) => entries)).toMatchObject([
      { rowNo: 2, documentNumber: null, marks: [{ code: MARK.DocumentNumberMissing }] },
      { rowNo: 3, documentNumber: null, marks: [{ code: MARK.DocumentNumberMissing }] },
    ]);
  });

  it('marks once an entry whose type is empty or not in use (2m)', () => {
    const [unknown] = check([{ voucherType: 'Phiếu xuất' }, { voucherType: 'Phiếu xuất' }]);
    expect(unknown?.entries).toMatchObject([
      {
        voucherType: null,
        marks: [{ code: MARK.VoucherTypeUnusable, params: { name: 'Phiếu xuất' } }],
      },
    ]);
    const [empty] = check([{ voucherType: null }]);
    expect(empty?.entries).toMatchObject([{ marks: [{ code: MARK.VoucherTypeMissing }] }]);
    const [capitals] = check([{ voucherType: 'PHIẾU CHI' }]);
    expect(capitals?.entries).toMatchObject([{ voucherType: { name: 'Phiếu chi' }, marks: [] }]);
  });
});

describe('entry import: rows of one number that differ (2l)', () => {
  const reminderOf = (over: TImportCells, first: TImportCells = {}) => {
    const [document] = check([receipt(first), receipt({ creditParty: 'DT00125', ...over })]);
    expect(document?.entries.map(rowNosOf)).toEqual([[2], [3]]);
    return document?.reminders;
  };
  const differs = (code: EEntryImportReminderCode, value: string | null, firstValue: string) => ({
    rowNo: 3,
    code,
    params: { documentNumber: 'PT00001', value, firstRowNo: 2, firstValue },
  });

  it('makes an entry of each, and says what differs', () => {
    expect(reminderOf({ documentDate: '11/07/2025' })).toEqual([
      differs(REMINDER.DocumentDateDiffers, '2025-07-11', '2025-07-10'),
    ]);
    expect(reminderOf({ voucherType: 'Phiếu chi' })).toEqual([
      differs(REMINDER.VoucherTypeDiffers, 'Phiếu chi', 'Phiếu thu'),
    ]);
    expect(reminderOf({ voucherType: null })).toEqual([
      differs(REMINDER.VoucherTypeDiffers, null, 'Phiếu thu'),
    ]);
    expect(reminderOf({ currency: 'USD', foreignAmount: 1000 })).toEqual([
      differs(REMINDER.CurrencyDiffers, 'USD', 'VND'),
    ]);
    expect(reminderOf({ postingDate: '02/08/2025' }, { postingDate: '31/07/2025' })).toEqual([
      differs(REMINDER.PostingDateDiffers, '2025-08-02', '2025-07-31'),
    ]);
  });

  it('compares what an empty cell stands for', () => {
    expect(reminderOf({ postingDate: '02/08/2025' })).toEqual([
      differs(REMINDER.PostingDateDiffers, '2025-08-02', '2025-07-10'),
    ]);
    const [same] = check([
      receipt(),
      receipt({ currency: 'VND', postingDate: '10/07/2025', voucherType: 'phiếu thu' }),
    ]);
    expect(same).toMatchObject({ reminders: [], entries: [{ rowNo: 2 }] });
  });

  it('tells a currency not in use from dong, though both make an entry in dong', () => {
    expect(reminderOf({ currency: 'ABC' })).toEqual([
      differs(REMINDER.CurrencyDiffers, 'ABC', 'VND'),
    ]);
  });

  it('has a sentence for each thing that differs, and compares with the first entry', () => {
    const [document] = check([
      receipt(),
      receipt({ documentDate: '11/07/2025' }),
      receipt({ documentDate: '12/07/2025', currency: 'USD', foreignAmount: 1000 }),
    ]);
    expect(
      document?.reminders.map(({ rowNo, code, params }) => [rowNo, code, params.firstRowNo]),
    ).toEqual([
      [3, REMINDER.DocumentDateDiffers, 2],
      [4, REMINDER.DocumentDateDiffers, 2],
      [4, REMINDER.CurrencyDiffers, 2],
    ]);
  });
});

describe('entry import: a document left out whole', () => {
  it('leaves out every row of a number for one bad row, and takes the others (S2, S5)', () => {
    const documents = check([
      { documentNumber: 'PC00006', amount: '1234567890123456' },
      { documentNumber: 'PC00006' },
      { documentNumber: 'PC00021', documentDate: '05/03/2026' },
      { documentNumber: 'PC00022' },
    ]);
    expect(documents.map(({ documentNumber, faults }) => [documentNumber, faults])).toEqual([
      ['PC00006', [{ rowNo: 2, code: FAULT.AmountTooLong, params: { digits: 16, max: 15 } }]],
      ['PC00021', [{ rowNo: 4, code: FAULT.PeriodNotFound, params: { date: '2026-03-05' } }]],
      ['PC00022', []],
    ]);
    expect(documents.map(({ entries }) => entries.length)).toEqual([0, 0, 1]);
  });

  it('says nothing more of one left out: no reminder, no entry', () => {
    const [document] = check([receipt({ amount: 0 }), receipt({ documentDate: '11/07/2025' })]);
    expect(document).toMatchObject({ reminders: [], entries: [] });
  });

  it('takes a row whose number shows an error for a document of its own', () => {
    const [broken, ...others] = check([{ documentNumber: { error: '#N/A' } }, {}]);
    expect(broken).toMatchObject({ documentNumber: null, faults: [{ code: FAULT.CellInError }] });
    expect(others).toMatchObject([{ documentNumber: 'PC00001', faults: [] }]);
  });

  it('does not repeat a number longer than one may be', () => {
    const [document] = check([{ documentNumber: 'P'.repeat(51) }]);
    expect(document).toMatchObject({
      documentNumber: null,
      faults: [{ code: FAULT.DocumentNumberTooLong }],
    });
  });

  it('takes 250 rows in one entry and leaves out a number of 251', () => {
    const rows = (count: number) => Array.from({ length: count }, () => ({}));
    expect(check(rows(250))).toMatchObject([{ faults: [], entries: [{ rowNo: 2 }] }]);
    expect(check(rows(251))).toMatchObject([
      {
        faults: [{ rowNo: 2, code: FAULT.TooManyRows, params: { rowCount: 251, max: 250 } }],
        entries: [],
      },
    ]);
    // Two days: two entries, each within the limit.
    const later = rows(130).map(() => ({ documentDate: '06/07/2025' }));
    expect(check([...rows(130), ...later])).toMatchObject([
      { faults: [], entries: [{ rowNo: 2 }, { rowNo: 132 }] },
    ]);
  });
});

describe('entry import: accounts still to be chosen (2j)', () => {
  const asked: TImportCells[] = [
    { misaDebitAccount: '6422' },
    { misaCreditAccount: null },
    { debitAccount: '112' },
    { misaDebitAccount: '1121', debitParty: null, creditFundSource: null },
  ].map((over, index) => ({ ...over, documentNumber: `PC0000${index}` }));

  it('says what is missing in the words of each question', () => {
    expect(check(asked).map(({ openAsks }) => openAsks)).toEqual([
      [{ rowNo: 2, code: FAULT.MisaAccountUnmapped, params: { misaAccountCode: '6422' } }],
      [{ rowNo: 3, code: FAULT.MisaAccountMissing, params: { side: EEntrySide.Credit } }],
      [{ rowNo: 4, code: FAULT.AccountUnusable, params: { accountCode: '112' } }],
      [{ rowNo: 5, code: FAULT.SameAccount, params: { accountCode: '1121' } }],
    ]);
  });

  it('has nothing open once an account is chosen', () => {
    const [document] = check([{ misaDebitAccount: '6422' }], {
      misaAccounts: [{ misaAccountCode: '6422', accountId: 'acc-5111' }],
    });
    expect(document).toMatchObject({ openAsks: [], faults: [] });
  });

  it('asks for no account in a row with a cell to correct first', () => {
    const documents = check([
      { documentNumber: 'PC00004', misaDebitAccount: { error: '#N/A' } },
      { documentNumber: 'PC00006', misaDebitAccount: '3'.repeat(21) },
      { documentNumber: 'PC00006', misaDebitAccount: '6422' },
    ]);
    expect(documents.map(({ faults, openAsks }) => [faults, openAsks])).toMatchObject([
      [[{ rowNo: 2, code: FAULT.CellInError }], []],
      [
        [{ rowNo: 3, code: FAULT.MisaAccountTooLong }],
        [{ rowNo: 4, code: FAULT.MisaAccountUnmapped }],
      ],
    ]);
  });

  it('tells a document that is left out anyway what else it lacks', () => {
    const [document] = check([{ misaDebitAccount: '6422', amount: 0 }]);
    expect(document).toMatchObject({
      faults: [{ code: FAULT.AmountInvalid }],
      openAsks: [{ code: FAULT.MisaAccountUnmapped }],
    });
  });
});

describe('entry import: entries in a foreign currency (2p)', () => {
  const dollars = (over: TImportCells = {}): TImportCells => ({
    misaDebitAccount: '1122',
    misaCreditAccount: '515',
    debitParty: null,
    debitFundSource: 'VCB-USD',
    creditFundSource: null,
    currency: 'USD',
    ...over,
  });

  const entryOf = (rows: TImportCells[], choices?: Partial<IEntryImportChoices>) => {
    const [entry] = check(rows, choices)[0]?.entries ?? [];
    if (entry === undefined) throw new Error('the rows make an entry');
    return entry;
  };

  it('marks a line without its foreign amount, empty or 0, by its account', () => {
    const over = { misaDebitAccount: '1122', misaCreditAccount: '131', creditParty: 'DT00140' };
    for (const foreignAmount of [null, 0]) {
      const entry = entryOf([dollars({ ...over, foreignAmount })]);
      expect(entry.rows.flatMap(({ lines }) => lines.flatMap(({ marks }) => marks))).toEqual([
        {
          code: MARK.ForeignAmountMissing,
          params: { accountCode: '1122', currencyCode: 'USD' },
        },
        {
          code: MARK.ForeignAmountMissing,
          params: { accountCode: '131', currencyCode: 'USD' },
        },
      ]);
    }
  });

  it('takes a revaluation, whose lines move by their dong alone', () => {
    const debt = dollars({ misaDebitAccount: '331', debitParty: 'DT00125', debitFundSource: null });
    expect(lineMarksOf(entryOf([debt]))).toEqual([]);
  });

  it('looks at the whole entry: one pair with an amount makes it no revaluation', () => {
    const entry = entryOf([dollars({ foreignAmount: 0 }), dollars({ foreignAmount: 100 })]);
    expect(lineMarksOf(entry)).toEqual([[2, MARK.ForeignAmountMissing]]);
  });

  it('marks nothing where no account follows the currency', () => {
    const over = { misaDebitAccount: '5111', debitFundSource: null, foreignAmount: 0 };
    expect(lineMarksOf(entryOf([dollars(over)]))).toEqual([]);
  });

  it('says nothing until every account of the entry is known', () => {
    const rows = [dollars({ misaCreditAccount: '6422' })];
    expect(lineMarksOf(entryOf(rows))).toEqual([]);
    const choose = (accountId: string) =>
      lineMarksOf(entryOf(rows, { misaAccounts: [{ misaAccountCode: '6422', accountId }] }));
    expect(choose('acc-515')).toEqual([]);
    expect(choose('acc-5111')).toEqual([[2, MARK.ForeignAmountMissing]]);
  });

  it('writes an entry in dong for a currency not in use, and marks it once', () => {
    const entry = entryOf([dollars({ currency: 'ABC' }), dollars({ currency: 'ABC' })]);
    expect(entry).toMatchObject({
      currencyCode: 'VND',
      marks: [{ code: MARK.CurrencyUnusable, params: { currencyCode: 'ABC' } }],
    });
    expect(lineMarksOf(entry)).toEqual([]);
  });
});
