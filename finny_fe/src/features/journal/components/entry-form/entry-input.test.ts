import { EDocumentNumberSource, EExchangeRateType, EJournalEntryInputMode } from '@finny/shared';

import {
  EMPTY_ENTRY_LINE,
  EMPTY_ENTRY_PAIR,
  EMPTY_ENTRY_SIDE,
  getNewEntryFormValues,
} from '../../form-schemas';
import {
  canPreviewEntry,
  compactEntryLines,
  compactEntryPairs,
  getEntryLineSlots,
  toJournalEntryInput,
} from './entry-input';

const RENT = { id: 'a-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' };
const BANK = { id: 'a-1121', code: '1121', name: 'Tiền Việt Nam' };
const rentLine = { ...EMPTY_ENTRY_LINE, account: RENT, debit: 3_000_000 };
const bankLine = { ...EMPTY_ENTRY_LINE, account: BANK, credit: 3_000_000 };
const extras = { expectedDocumentNumber: 'PKT-2027-00001', files: [] };

const PAYABLE = { id: 'a-331', code: '331', name: 'Phải trả người bán' };
const VAT = { id: 'a-133', code: '133', name: 'Thuế GTGT được khấu trừ' };
const PARTNER = { id: 'p-1', code: 'DT00150', name: 'Sông Hồng' };
const rentPair = {
  ...EMPTY_ENTRY_PAIR,
  debitAccount: RENT,
  creditAccount: PAYABLE,
  amount: 30_000_000,
  description: 'Thuê văn phòng tháng 2',
  credit: { ...EMPTY_ENTRY_SIDE, partner: PARTNER, dueDate: '2027-02-28' },
};
const vatPair = {
  ...EMPTY_ENTRY_PAIR,
  debitAccount: VAT,
  creditAccount: PAYABLE,
  amount: 3_000_000,
};

describe('compactEntryLines', () => {
  it('moves the filled rows up over the blank ones and keeps two rows at least', () => {
    expect(compactEntryLines([EMPTY_ENTRY_LINE, rentLine, EMPTY_ENTRY_LINE, bankLine])).toEqual([
      rentLine,
      bankLine,
    ]);
    expect(compactEntryLines([EMPTY_ENTRY_LINE, rentLine, EMPTY_ENTRY_LINE])).toEqual([
      rentLine,
      EMPTY_ENTRY_LINE,
    ]);
  });
});

describe('compactEntryPairs', () => {
  it('moves the filled pairs up and keeps one pair at least', () => {
    expect(compactEntryPairs([EMPTY_ENTRY_PAIR, rentPair, EMPTY_ENTRY_PAIR, vatPair])).toEqual([
      rentPair,
      vatPair,
    ]);
    expect(compactEntryPairs([EMPTY_ENTRY_PAIR, EMPTY_ENTRY_PAIR])).toEqual([EMPTY_ENTRY_PAIR]);
  });
});

describe('getEntryLineSlots', () => {
  it('finds the row of each line the server numbers, blank rows skipped', () => {
    const values = {
      inputMode: EJournalEntryInputMode.Line,
      lines: [EMPTY_ENTRY_LINE, rentLine, EMPTY_ENTRY_LINE, bankLine],
      pairs: [],
    };

    expect(getEntryLineSlots(values).map(({ row, side }) => [row, side])).toEqual([
      [1, null],
      [3, null],
    ]);
  });

  it('gives each pair two lines, its debit one first', () => {
    const values = {
      inputMode: EJournalEntryInputMode.Pair,
      lines: [],
      pairs: [EMPTY_ENTRY_PAIR, rentPair],
    };

    expect(
      getEntryLineSlots(values).map(({ row, side, account }) => ({ row, side, account })),
    ).toEqual([
      { row: 1, side: 'debit', account: RENT },
      { row: 1, side: 'credit', account: PAYABLE },
    ]);
  });
});

describe('toJournalEntryInput', () => {
  const values = { ...getNewEntryFormValues('2027-01-12'), lines: [rentLine, bankLine] };

  it('sends the number expected while the user typed none', () => {
    const input = toJournalEntryInput(values, extras);

    expect(input).toMatchObject({
      postingDate: '2027-01-12',
      documentNumberSource: EDocumentNumberSource.System,
      documentNumber: null,
      expectedDocumentNumber: 'PKT-2027-00001',
      currencyCode: 'VND',
    });
    expect(input.lines.map(({ accountId, debit, credit }) => [accountId, debit, credit])).toEqual([
      ['a-6427', 3_000_000, 0],
      ['a-1121', 0, 3_000_000],
    ]);
  });

  it('sends the number typed, and no expected one', () => {
    const typed = {
      ...values,
      documentNumberSource: EDocumentNumberSource.Manual,
      documentNumber: ' PKT-2027-00099 ',
    };

    expect(toJournalEntryInput(typed, extras)).toMatchObject({
      documentNumberSource: EDocumentNumberSource.Manual,
      documentNumber: 'PKT-2027-00099',
      expectedDocumentNumber: null,
    });
  });

  it('sends the foreign amount and the rate type of a line in dollars, and no rate', () => {
    const paid = {
      ...bankLine,
      foreignAmount: '1200.5',
      rateType: EExchangeRateType.Book,
      isRateTypeChosen: true,
    };
    const inDollars = { ...values, currencyCode: 'USD', lines: [rentLine, paid] };
    const input = toJournalEntryInput(inDollars, extras);

    expect(input.lines).toMatchObject([
      { debit: 3_000_000, foreignAmount: null, rateType: null },
      { credit: 3_000_000, foreignAmount: '1200.5', rateType: EExchangeRateType.Book },
    ]);
    expect(Object.keys(input)).not.toContain('exchangeRate');
    expect(Object.keys(input.lines[1] ?? {})).not.toContain('lineExchangeRate');
  });

  it('leaves the blank rows out', () => {
    const withBlank = { ...values, lines: [rentLine, EMPTY_ENTRY_LINE, bankLine] };

    expect(toJournalEntryInput(withBlank, extras).lines).toHaveLength(2);
  });

  it('sends an indicator chosen by hand under the number its line is sent with (field 18)', () => {
    const place = { groupNo: 1, contraAccountText: '6427' };
    const indicator = { id: 'cfi-07', code: '07', name: 'Tiền chi khác' };
    const cashFlowChoices = [{ ...place, indicator }];
    const byLine = {
      ...values,
      lines: [rentLine, EMPTY_ENTRY_LINE, { ...bankLine, cashFlowChoices }],
    };
    const inPairs = {
      ...values,
      inputMode: EJournalEntryInputMode.Pair,
      pairs: [vatPair, { ...rentPair, credit: { ...rentPair.credit, cashFlowChoices } }],
    };

    expect(toJournalEntryInput(byLine, extras).cashFlowOverrides).toEqual([
      { ...place, lineNo: 2, indicatorId: 'cfi-07' },
    ]);
    expect(toJournalEntryInput(inPairs, extras).cashFlowOverrides).toEqual([
      { ...place, lineNo: 4, indicatorId: 'cfi-07' },
    ]);
  });
});

describe('toJournalEntryInput of pairs', () => {
  const values = {
    ...getNewEntryFormValues('2027-02-12'),
    inputMode: EJournalEntryInputMode.Pair,
    lines: [rentLine],
    pairs: [rentPair, EMPTY_ENTRY_PAIR, vatPair],
  };

  it('sends each pair as its debit line and its credit line, of one pairNo', () => {
    const input = toJournalEntryInput(values, extras);

    expect(input.inputMode).toBe(EJournalEntryInputMode.Pair);
    expect(
      input.lines.map(({ pairNo, accountId, debit, credit }) => [pairNo, accountId, debit, credit]),
    ).toEqual([
      [1, 'a-6427', 30_000_000, 0],
      [1, 'a-331', 0, 30_000_000],
      [2, 'a-133', 3_000_000, 0],
      [2, 'a-331', 0, 3_000_000],
    ]);
    expect(input.lines[1]).toMatchObject({
      partnerId: 'p-1',
      dueDate: '2027-02-28',
      description: 'Thuê văn phòng tháng 2',
    });
  });

  it('is previewed once every pair has its two accounts', () => {
    expect(canPreviewEntry(values)).toBe(true);
    expect(canPreviewEntry({ ...values, pairs: [{ ...rentPair, creditAccount: null }] })).toBe(
      false,
    );
  });
});
