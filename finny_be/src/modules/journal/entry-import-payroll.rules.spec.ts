import { foldSearchText } from '@finny/shared';
import {
  IMPORT_CATALOGUES,
  importChoices,
  importRows,
  TImportCells,
} from '../../testing/entry-import.fixtures';
import { indexEntryImportChoices } from './entry-import-account.rules';
import { hasPayrollRow } from './entry-import-payroll.rules';
import { checkImportRow } from './entry-import-row.rules';

const PAY_ITEM = 'Lương và các khoản trích theo lương';

const CATALOGUES = {
  ...IMPORT_CATALOGUES,
  expenseItems: new Map([
    ...IMPORT_CATALOGUES.expenseItems,
    [foldSearchText(PAY_ITEM), { id: 'id-LUONG', code: 'LUONG' }],
  ]),
};

const hasPayroll = (rows: TImportCells[], choices = importChoices()): boolean => {
  const index = indexEntryImportChoices(choices);
  return hasPayrollRow(
    importRows(...rows).map((row) => checkImportRow(row, CATALOGUES, index)),
    CATALOGUES,
  );
};

describe('hasPayrollRow (QT-59 d)', () => {
  it.each<[string, TImportCells]>([
    ['a Finny account of pay', { debitAccount: '3341' }],
    ['one no line takes, by its number', { debitAccount: '334' }],
    ['the account of pay in the old books', { misaDebitAccount: '3341' }],
    ['one of the old books that no Finny account stands for yet', { misaCreditAccount: '3348' }],
    ['the expense item of pay', { misaDebitAccount: '6427', expenseItem: PAY_ITEM }],
    ['it on an account that has no place for one', { expenseItem: PAY_ITEM.toUpperCase() }],
  ])('finds %s among the rows', (_what, cells) => {
    expect(hasPayroll([{}, cells])).toBe(true);
  });

  it('finds an account of pay that was chosen for another', () => {
    const rows = [{ misaDebitAccount: '333' }];
    const misaAccounts = [{ misaAccountCode: '333', accountId: 'acc-3341' }];

    expect([hasPayroll(rows), hasPayroll(rows, importChoices({ misaAccounts }))]).toEqual([
      false,
      true,
    ]);
  });

  it('finds nothing in what is owed to others, nor in another expense item', () => {
    expect(
      hasPayroll([
        { debitAccount: '3388' },
        { misaDebitAccount: '6427', expenseItem: 'Thuê văn phòng' },
      ]),
    ).toBe(false);
  });
});
