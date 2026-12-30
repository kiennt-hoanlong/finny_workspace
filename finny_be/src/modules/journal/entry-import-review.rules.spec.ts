import {
  EEntryImportAskCode,
  EEntryImportColumn,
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
import { checkEntryImportRows } from './entry-import-document.rules';
import { IEntryImportKnownEntry } from './entry-import-duplicate.rules';
import { composeEntryImportReview } from './entry-import-review.rules';

const FILE = { id: 'file-1', fileName: 'so-nhat-ky-chung-07-2025.xlsx' };

const DRAFT: IEntryImportKnownEntry = {
  id: 'draft-1',
  entryNumber: null,
  voucherTypeId: 'type-Phiếu chi',
  documentDate: '2025-07-05',
  postingDate: '2025-07-05',
  currencyCode: 'VND',
  lineCount: 2,
  totalAmount: 1_000_000,
  importFileName: null,
};

const review = (
  rows: TImportCells[],
  {
    choices,
    known = [],
  }: {
    choices?: Partial<IEntryImportChoices>;
    known?: IEntryImportKnownEntry[];
  } = {},
) => {
  const index = indexEntryImportChoices(importChoices(choices));
  return composeEntryImportReview(
    FILE,
    checkEntryImportRows(importRows(...rows), IMPORT_CATALOGUES, index),
    index,
    {
      ...IMPORT_CATALOGUES,
      misaAccountNames: new Map([['6422', 'Chi phí quản lý doanh nghiệp']]),
      ownerNames: new Map(),
      known: new Map([['PC00001', known]]),
      canEdit: true,
    },
  );
};

describe('entry import: "màn hình kiểm"', () => {
  it('has nothing to say of a file without anything to choose', () => {
    expect(review([{}, { documentNumber: 'PC00002' }, { documentNumber: 'PC00002' }])).toEqual({
      ...FILE,
      fromMonth: '2025-07',
      toMonth: '2025-07',
      rowCount: 3,
      documentCount: 2,
      entryCount: 2,
      asks: [],
      matches: [
        {
          misaAccountCode: '1121',
          accountName: null,
          account: { id: 'acc-1121', code: '1121', name: '1121' },
          rows: [2, 3, 4].map((rowNo) => ({
            rowNo,
            side: EEntrySide.Credit,
            documentNumber: rowNo === 2 ? 'PC00001' : 'PC00002',
            amount: 20_000_000,
            account: null,
          })),
        },
        {
          misaAccountCode: '331',
          accountName: null,
          account: { id: 'acc-331', code: '331', name: '331' },
          rows: [2, 3, 4].map((rowNo) => ({
            rowNo,
            side: EEntrySide.Debit,
            documentNumber: rowNo === 2 ? 'PC00001' : 'PC00002',
            amount: 20_000_000,
            account: null,
          })),
        },
      ],
      duplicates: [],
      duplicatesKey: expect.any(String) as string,
      reminders: [],
      unkeptChoices: [],
      unusedValues: [],
      marks: [],
      skipped: [],
    });
  });

  it('tells the months of the posting dates, those out of the range left out', () => {
    const rows = [
      { documentNumber: 'PC1', postingDate: '02/01/2026' },
      { documentNumber: 'PC2', documentDate: '05/08/2025' },
      { documentNumber: 'PC3', documentDate: '05/01/2020' },
      { documentNumber: 'PC4', documentDate: 'hôm qua' },
    ];
    expect(review(rows)).toMatchObject({ fromMonth: '2025-08', toMonth: '2026-01' });
    expect(review([{ documentDate: '05/01/2020' }])).toMatchObject({
      fromMonth: null,
      toMonth: null,
      entryCount: 0,
    });
  });

  it('gathers the rows of an old account, and those of an account of the file', () => {
    const rows = [
      { misaDebitAccount: '6422' },
      { documentNumber: 'PC00002', misaDebitAccount: '6422', amount: 5_000_000 },
      { documentNumber: 'PC00002', debitAccount: '333', debitParty: null },
    ];
    const asked = review(rows);
    expect(asked.entryCount).toBe(0);
    expect(asked.asks).toEqual([
      {
        code: EEntryImportAskCode.MisaAccountUnmapped,
        accountCode: '6422',
        accountName: 'Chi phí quản lý doanh nghiệp',
        suggestedCode: null,
        account: null,
        rows: [
          {
            rowNo: 2,
            side: EEntrySide.Debit,
            documentNumber: 'PC00001',
            amount: 20_000_000,
            account: null,
          },
          {
            rowNo: 3,
            side: EEntrySide.Debit,
            documentNumber: 'PC00002',
            amount: 5_000_000,
            account: null,
          },
        ],
        isAnswered: false,
      },
      {
        code: EEntryImportAskCode.AccountUnusable,
        accountCode: '333',
        accountName: null,
        suggestedCode: '33311',
        account: null,
        rows: [
          {
            rowNo: 4,
            side: EEntrySide.Debit,
            documentNumber: 'PC00002',
            amount: 20_000_000,
            account: null,
          },
        ],
        isAnswered: false,
      },
    ]);
  });

  it('counts an entry in once each of its rows has an account', () => {
    const rows = [
      { misaDebitAccount: '6422' },
      { documentNumber: 'PC00002', misaDebitAccount: '6422' },
    ];
    const ofRow = { rows: [{ rowNo: 2, side: EEntrySide.Debit, accountId: 'acc-5111' }] };
    const half = review(rows, { choices: ofRow });
    expect(half.entryCount).toBe(1);
    expect(half.asks).toMatchObject([
      { isAnswered: false, rows: [{ account: { code: '5111' } }, { account: null }] },
    ]);
    const misaAccounts = [{ misaAccountCode: '6422', accountId: 'acc-5111' }];
    expect(review(rows, { choices: { misaAccounts } })).toMatchObject({
      entryCount: 2,
      asks: [
        {
          isAnswered: true,
          account: { code: '5111' },
          // Both go to the account of their line.
          rows: [{ account: null }, { account: null }],
        },
      ],
    });
  });

  it('says of a matched account what its rows go to, and which row goes elsewhere (1426-q2)', () => {
    const choices = {
      misaAccounts: [{ misaAccountCode: '331', accountId: 'acc-3388' }],
      rows: [{ rowNo: 3, side: EEntrySide.Debit, accountId: 'acc-131' }],
    };
    const { matches } = review([{}, { documentNumber: 'PC00002' }], { choices });
    expect(matches.find(({ misaAccountCode }) => misaAccountCode === '331')).toMatchObject({
      account: { code: '3388' },
      rows: [
        { rowNo: 2, account: null },
        { rowNo: 3, account: { code: '131' } },
      ],
    });
  });

  it('asks one by one of the rows without an old account, and of those with one account twice', () => {
    const same = { misaDebitAccount: '1121', debitParty: null, creditFundSource: null };
    const { asks } = review([
      { misaDebitAccount: null, misaCreditAccount: null },
      { misaDebitAccount: null },
      same,
      same,
    ]);
    expect(
      asks.map(({ code, rows }) => [code, rows.map(({ rowNo, side }) => [rowNo, side])]),
    ).toEqual([
      [EEntryImportAskCode.MisaAccountMissing, [[2, EEntrySide.Debit]]],
      [EEntryImportAskCode.MisaAccountMissing, [[2, EEntrySide.Credit]]],
      [EEntryImportAskCode.MisaAccountMissing, [[3, EEntrySide.Debit]]],
      [
        EEntryImportAskCode.SameAccount,
        [
          [4, EEntrySide.Debit],
          [4, EEntrySide.Credit],
        ],
      ],
      [
        EEntryImportAskCode.SameAccount,
        [
          [5, EEntrySide.Debit],
          [5, EEntrySide.Credit],
        ],
      ],
    ]);
  });

  it('counts out the entry whose rows go into a draft', () => {
    const rows = [{}, { documentNumber: 'PC00002' }];
    expect(review(rows, { known: [DRAFT] })).toMatchObject({
      entryCount: 2,
      duplicates: [{ rowNo: 2, mergedInto: null }],
    });
    const merges = [{ rowNo: 2, journalEntryId: 'draft-1' }];
    expect(review(rows, { known: [DRAFT], choices: { merges } })).toMatchObject({
      entryCount: 1,
      duplicates: [{ rowNo: 2, mergedInto: 'draft-1' }],
    });
  });

  it('says once what both sides of a row lack, and in the order of the rows', () => {
    const { marks } = review([
      {
        documentNumber: null,
        misaDebitAccount: '131',
        misaCreditAccount: '331',
        creditFundSource: null,
        debitParty: null,
        dueDate: 'cuối tháng',
      },
    ]);
    expect(marks).toEqual([
      { rowNo: 2, code: EEntryImportMarkCode.DocumentNumberMissing, params: {} },
      {
        rowNo: 2,
        code: EEntryImportMarkCode.PartyMissing,
        params: { accountCode: '131', side: EEntrySide.Debit },
      },
      { rowNo: 2, code: EEntryImportMarkCode.DueDateInvalid, params: {} },
      {
        rowNo: 2,
        code: EEntryImportMarkCode.PartyMissing,
        params: { accountCode: '331', side: EEntrySide.Credit },
      },
    ]);
  });

  it('puts the reminders of the rows and of their numbers together', () => {
    const typed = { misaDebitAccount: '331', debitAccount: '3388' };
    const { reminders } = review([typed, { ...typed, documentDate: '06/07/2025' }]);
    expect(reminders.map(({ rowNo, code }) => [rowNo, code])).toEqual([
      [2, EEntryImportReminderCode.AccountNotInLookup],
      [3, EEntryImportReminderCode.AccountNotInLookup],
      [3, EEntryImportReminderCode.DocumentDateDiffers],
    ]);
  });

  it('gathers what is left out by its cell and the accounts that do not use it', () => {
    const { unusedValues } = review([{ department: 'KT' }, { department: 'HC' }]);
    expect(unusedValues).toEqual([
      {
        column: EEntryImportColumn.Department,
        accountCodes: ['331', '1121'],
        rows: [
          { rowNo: 2, value: 'KT' },
          { rowNo: 3, value: 'HC' },
        ],
      },
    ]);
  });

  it('lists what is left out with all that is wrong with it, and asks nothing of it', () => {
    const skipped = review([
      { misaDebitAccount: '6422' },
      { amount: 0, dueDate: 'cuối tháng', department: 'KT' },
    ]);
    expect(skipped).toMatchObject({
      rowCount: 2,
      documentCount: 1,
      entryCount: 0,
      asks: [],
      marks: [],
      unusedValues: [],
      skipped: [
        {
          documentNumber: 'PC00001',
          rowNos: [2, 3],
          faults: [
            {
              rowNo: 2,
              code: EEntryImportFaultCode.MisaAccountUnmapped,
              params: { misaAccountCode: '6422' },
            },
            { rowNo: 3, code: EEntryImportFaultCode.AmountInvalid, params: {} },
          ],
          totalAmount: 20_000_000,
        },
      ],
    });
  });

  it('adds up the rows of a document left out, unless one has no amount to add', () => {
    const totalOf = (...rows: TImportCells[]) =>
      review(rows.map((row) => ({ ...row, documentDate: '05/07/2024' }))).skipped[0]?.totalAmount;
    expect(totalOf({ amount: 1_500_000 }, { amount: '2.000.000' })).toBe(3_500_000);
    expect(totalOf({ amount: 1_500_000 }, { amount: 0 })).toBe(1_500_000);
    expect(totalOf({ amount: 1_500_000 }, { amount: null })).toBeNull();
    expect(totalOf({ amount: 1_500_000 }, { amount: -500_000 })).toBeNull();
    expect(totalOf({ amount: 1_500_000 }, { amount: 1000.5 })).toBeNull();
    expect(totalOf({ amount: 1_500_000 }, { amount: '1234567890123456' })).toBeNull();
  });
});
