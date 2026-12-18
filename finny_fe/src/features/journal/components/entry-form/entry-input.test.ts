import { EDocumentNumberSource } from '@finny/shared';

import { EMPTY_ENTRY_LINE, getNewEntryFormValues } from '../../form-schemas';
import { compactEntryLines, getRowsOfLineNos, toJournalEntryInput } from './entry-input';

const RENT = { id: 'a-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' };
const BANK = { id: 'a-1121', code: '1121', name: 'Tiền Việt Nam' };
const rentLine = { ...EMPTY_ENTRY_LINE, account: RENT, debit: 3_000_000 };
const bankLine = { ...EMPTY_ENTRY_LINE, account: BANK, credit: 3_000_000 };
const extras = { expectedDocumentNumber: 'PKT-2027-00001', files: [] };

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

describe('getRowsOfLineNos', () => {
  it('finds the row of each line the server numbers, blank rows skipped', () => {
    expect(getRowsOfLineNos([EMPTY_ENTRY_LINE, rentLine, EMPTY_ENTRY_LINE, bankLine])).toEqual([
      1, 3,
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
      exchangeRate: '1',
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

  it('leaves the blank rows out', () => {
    const withBlank = { ...values, lines: [rentLine, EMPTY_ENTRY_LINE, bankLine] };

    expect(toJournalEntryInput(withBlank, extras).lines).toHaveLength(2);
  });
});
