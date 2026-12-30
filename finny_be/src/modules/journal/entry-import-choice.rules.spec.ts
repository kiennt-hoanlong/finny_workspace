import { EEntryImportUnkeptReason, EEntrySide, IEntryImportChoices } from '@finny/shared';
import {
  IMPORT_CATALOGUES,
  importChoices,
  importRows,
  TImportCells,
} from '../../testing/entry-import.fixtures';
import { indexEntryImportChoices } from './entry-import-account.rules';
import { sortLookupChoices } from './entry-import-choice.rules';
import { checkEntryImportRows } from './entry-import-document.rules';

const OWNERS = new Map([['acc-64171', 'Hoàn Long']]);

const sort = (rows: TImportCells[], choices: Partial<IEntryImportChoices>) => {
  const index = indexEntryImportChoices(importChoices(choices));
  const documents = checkEntryImportRows(importRows(...rows), IMPORT_CATALOGUES, index);
  return sortLookupChoices(
    documents,
    { lookup: IMPORT_CATALOGUES.lookup, ownerNames: OWNERS },
    index,
  );
};

const chooseFor = (misaAccountCode: string, accountId: string) => ({
  misaAccounts: [{ misaAccountCode, accountId }],
});

const NONE = { kept: [], unkept: [] };

const unkept = (
  reason: EEntryImportUnkeptReason,
  misaAccountCode: string,
  accountCode: string | null,
  companyName: string | null = null,
) => ({ kept: [], unkept: [{ reason, misaAccountCode, accountCode, companyName }] });

describe('entry import: what "Lưu vào bảng tra" keeps', () => {
  it('keeps the account chosen for an old one the table has none for, once', () => {
    const rows = [{ misaDebitAccount: '6422' }, { misaDebitAccount: '6422' }];
    expect(sort(rows, {})).toEqual(NONE);
    expect(sort(rows, chooseFor('6422', 'acc-6421'))).toEqual({
      kept: [{ misaAccountCode: '6422', accountId: 'acc-6421' }],
      unkept: [],
    });
    // The account the table gave takes no line any more.
    expect(sort([{ misaDebitAccount: '6418' }], chooseFor('6418', 'acc-6427'))).toMatchObject({
      kept: [{ misaAccountCode: '6418', accountId: 'acc-6427' }],
    });
  });

  it('keeps nothing while the box is unticked, and says nothing of it', () => {
    const rows = [{ misaDebitAccount: '6422' }, { misaDebitAccount: '9999' }];
    const misaAccounts = [
      { misaAccountCode: '6422', accountId: 'acc-6421' },
      { misaAccountCode: '9999', accountId: 'acc-6421' },
    ];
    expect(sort(rows, { misaAccounts, isLookupSaved: false })).toEqual(NONE);
  });

  it('leaves the table as it is after another account for a matched one, and says so (1426-q1)', () => {
    expect(sort([{}], chooseFor('331', 'acc-3388'))).toEqual(
      unkept(EEntryImportUnkeptReason.LookupKept, '331', '3388'),
    );
    // The same account again changes nothing.
    expect(sort([{}], chooseFor('331', 'acc-331'))).toEqual(NONE);
  });

  it('keeps the choice made for a document left out for another reason', () => {
    const row = { misaDebitAccount: '6422', amount: 0 };
    expect(sort([row], chooseFor('6422', 'acc-6421')).kept).toEqual([
      { misaAccountCode: '6422', accountId: 'acc-6421' },
    ]);
  });

  it('does not keep an account of one company, and names the company (2s)', () => {
    expect(sort([{ misaDebitAccount: '6422' }], chooseFor('6422', 'acc-64171'))).toEqual(
      unkept(EEntryImportUnkeptReason.OwnAccount, '6422', '64171', 'Hoàn Long'),
    );
  });

  it('does not keep the choice for an account the table does not have', () => {
    expect(sort([{ misaDebitAccount: '9999' }], chooseFor('9999', 'acc-6421'))).toEqual(
      unkept(EEntryImportUnkeptReason.CodeUnknown, '9999', '6421'),
    );
  });

  it('keeps none of the accounts of rows that were given different ones', () => {
    const rows = [{ misaDebitAccount: '6422' }, { misaDebitAccount: '6422' }];
    const choices = {
      ...chooseFor('6422', 'acc-6421'),
      rows: [{ rowNo: 3, side: EEntrySide.Debit, accountId: 'acc-6427' }],
    };
    expect(sort(rows, choices)).toEqual(
      unkept(EEntryImportUnkeptReason.ChoicesDiffer, '6422', null),
    );
  });

  it('leaves as it is an account in use the table gives already', () => {
    const typed = { misaDebitAccount: '331', debitAccount: '333' };
    const choose = (accountId: string) => ({ accounts: [{ accountCode: '333', accountId }] });
    expect(sort([typed], choose('acc-33311'))).toEqual(
      unkept(EEntryImportUnkeptReason.LookupKept, '331', '33311'),
    );
    expect(sort([typed], choose('acc-331'))).toEqual(NONE);
  });

  it('keeps the account chosen for one of the file, beside an old one without any', () => {
    const typed = { misaDebitAccount: '6422', debitAccount: '333' };
    const accounts = [{ accountCode: '333', accountId: 'acc-33311' }];
    expect(sort([typed], { accounts })).toEqual({
      kept: [{ misaAccountCode: '6422', accountId: 'acc-33311' }],
      unkept: [],
    });
    expect(sort([{ ...typed, misaDebitAccount: null }], { accounts })).toEqual(NONE);
  });

  it('leaves the table as it is after a row with one account on both sides, and says so (2h)', () => {
    const row = { misaDebitAccount: '1121', debitParty: null, creditFundSource: null };
    const choose = (accountId: string) =>
      sort([row], { rows: [{ rowNo: 2, side: EEntrySide.Debit, accountId }] });
    expect(sort([row], {})).toEqual(NONE);
    // Nothing of the credit, which stays as it was.
    expect(choose('acc-5111')).toEqual(unkept(EEntryImportUnkeptReason.LookupKept, '1121', '5111'));
    expect(choose('acc-64171')).toEqual(
      unkept(EEntryImportUnkeptReason.OwnAccount, '1121', '64171', 'Hoàn Long'),
    );
  });

  it('keeps the account chosen for such a row when the table has none for its old one', () => {
    const row = {
      misaDebitAccount: '6422',
      debitAccount: '1121',
      debitParty: null,
      creditFundSource: null,
    };
    const rows = [{ rowNo: 2, side: EEntrySide.Debit, accountId: 'acc-6421' }];
    expect(sort([row], { rows })).toEqual({
      kept: [{ misaAccountCode: '6422', accountId: 'acc-6421' }],
      unkept: [],
    });
  });

  it('sorts what it keeps by old account, the order the table is locked in', () => {
    const rows = [
      { misaDebitAccount: '6422' },
      { misaDebitAccount: '5111', debitParty: null, misaCreditAccount: '6418' },
    ];
    const misaAccounts = [
      { misaAccountCode: '6422', accountId: 'acc-6421' },
      { misaAccountCode: '6418', accountId: 'acc-6427' },
    ];
    expect(sort(rows, { misaAccounts }).kept.map((kept) => kept.misaAccountCode)).toEqual([
      '6418',
      '6422',
    ]);
  });
});
