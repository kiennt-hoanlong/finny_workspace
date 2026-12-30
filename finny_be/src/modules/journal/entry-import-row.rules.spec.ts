import {
  EEntryImportAskCode,
  EEntryImportColumn,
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
import { IEntryImportLine } from './entry-import-line.rules';
import { checkImportRow, IEntryImportCheckedRow } from './entry-import-row.rules';

const { Debit, Credit } = EEntrySide;
const ASK = EEntryImportAskCode;
const MARK = EEntryImportMarkCode;

const check = (
  over: TImportCells,
  choices: Partial<IEntryImportChoices> = {},
): IEntryImportCheckedRow => {
  const [row] = importRows(over);
  if (row === undefined) throw new Error('the row is not empty');
  return checkImportRow(row, IMPORT_CATALOGUES, indexEntryImportChoices(importChoices(choices)));
};

const lineOf = (side: EEntrySide, { lines }: IEntryImportCheckedRow): IEntryImportLine => {
  const line = lines.find((each) => each.side === side);
  if (line === undefined) throw new Error(`the ${side} side has an account`);
  return line;
};

const accountsOf = ({ lines }: IEntryImportCheckedRow) => lines.map(({ account }) => account.code);

const marksOf = ({ lines }: IEntryImportCheckedRow) =>
  lines.flatMap(({ side, marks }) => marks.map(({ code, params }) => ({ side, code, params })));

/** No party on the debit side and nothing to complete: 5111 to VCB-MD. */
const CLEAN: TImportCells = { misaDebitAccount: '5111', debitParty: null };

describe('entry import: the accounts of a row (2e, 2g, 2i)', () => {
  it('goes by the lookup table, and keeps the old account', () => {
    const row = check({});
    expect(accountsOf(row)).toEqual(['331', '1121']);
    expect(row.lines.map(({ misaAccountCode }) => misaAccountCode)).toEqual(['331', '1121']);
    expect(row).toMatchObject({ asks: [], reminders: [], unused: [] });
    expect(marksOf(row)).toEqual([]);
  });

  it('gives an old account another one than the table for this import (1426-q1)', () => {
    const misaAccounts = [{ misaAccountCode: '331', accountId: 'acc-3388' }];
    const ofCode = check({}, { misaAccounts });
    expect(accountsOf(ofCode)).toEqual(['3388', '1121']);
    expect(ofCode).toMatchObject({
      asks: [],
      matches: [
        { misaAccountCode: '331', account: { code: '3388' }, side: { isChosen: true } },
        { misaAccountCode: '1121', account: { code: '1121' }, side: { isChosen: false } },
      ],
    });
    // One that takes no line leaves that of the table.
    const unusable = [{ misaAccountCode: '331', accountId: 'acc-6418' }];
    expect(accountsOf(check({}, { misaAccounts: unusable }))).toEqual(['331', '1121']);
  });

  it('gives one row another account than the rest of its old one (1426-q2)', () => {
    const misaAccounts = [{ misaAccountCode: '331', accountId: 'acc-3388' }];
    const rows = [{ rowNo: 2, side: Debit, accountId: 'acc-131' }];
    const row = check({}, { misaAccounts, rows });
    expect(accountsOf(row)).toEqual(['131', '1121']);
    // Its line still says what the others go to.
    expect(row.matches[0]).toMatchObject({
      account: { code: '3388' },
      side: { account: { code: '131' }, isChosen: true },
    });
  });

  it('keeps a usable account of the file whatever is chosen for its old one (1426-q2)', () => {
    const choices = {
      misaAccounts: [{ misaAccountCode: '331', accountId: 'acc-3388' }],
      rows: [{ rowNo: 2, side: Debit, accountId: 'acc-131' }],
    };
    const row = check({ debitAccount: '331' }, choices);
    expect(accountsOf(row)).toEqual(['331', '1121']);
    expect(row.matches.map(({ misaAccountCode }) => misaAccountCode)).toEqual(['1121']);
  });

  it('asks for an account the table has none for, or one no line may be written to', () => {
    for (const misaDebitAccount of ['6422', '6418', '9999']) {
      expect(check({ misaDebitAccount }).asks).toEqual([
        {
          code: ASK.MisaAccountUnmapped,
          accountCode: misaDebitAccount,
          suggestedCode: null,
          account: null,
          sides: [{ side: Debit, account: null, isChosen: false }],
          isAnswered: false,
        },
      ]);
    }
  });

  it('takes the account chosen for the old one, and the one of the row before it', () => {
    const misaAccounts = [{ misaAccountCode: '6422', accountId: 'acc-6421' }];
    const ofCode = check({ misaDebitAccount: '6422' }, { misaAccounts });
    expect(accountsOf(ofCode)).toEqual(['6421', '1121']);
    expect(ofCode.asks).toMatchObject([
      { isAnswered: true, sides: [{ account: { code: '6421' } }] },
    ]);
    const rows = [{ rowNo: 2, side: Debit, accountId: 'acc-6427' }];
    expect(accountsOf(check({ misaDebitAccount: '6422' }, { misaAccounts, rows }))).toEqual([
      '6427',
      '1121',
    ]);
  });

  it('asks again once the account chosen takes no line any more', () => {
    const misaAccounts = [{ misaAccountCode: '6422', accountId: 'acc-6418' }];
    const row = check({ misaDebitAccount: '6422' }, { misaAccounts });
    expect(row.asks).toMatchObject([{ isAnswered: false, sides: [{ account: null }] }]);
  });

  it('asks row by row for an empty old account, on either side', () => {
    const empty = { misaDebitAccount: null, misaCreditAccount: null };
    expect(check(empty).asks).toMatchObject([
      { code: ASK.MisaAccountMissing, accountCode: null, sides: [{ side: Debit }] },
      { code: ASK.MisaAccountMissing, accountCode: null, sides: [{ side: Credit }] },
    ]);
    const rows = [{ rowNo: 2, side: Credit, accountId: 'acc-1111' }];
    const chosen = check({ misaCreditAccount: null }, { rows });
    expect(accountsOf(chosen)).toEqual(['331', '1111']);
    expect(lineOf(Credit, chosen).misaAccountCode).toBeNull();
  });

  it.each([
    ['112', '1121'],
    // S7: the first one below it, whatever its depth.
    ['333', '33311'],
    ['6418', null],
    ['64170', null],
  ])('asks for another account than %s, and suggests %s', (debitAccount, suggestedCode) => {
    const asked = { code: ASK.AccountUnusable, accountCode: debitAccount, suggestedCode };
    expect(check({ debitAccount }).asks).toMatchObject([asked]);
    const accounts = [{ accountCode: debitAccount, accountId: 'acc-5111' }];
    const chosen = check({ debitAccount }, { accounts });
    expect(accountsOf(chosen)).toEqual(['5111', '1121']);
    expect(chosen.asks).toMatchObject([{ ...asked, isAnswered: true }]);
  });

  it('takes an account of the file and reminds that the table does not give it (2i)', () => {
    const reminder = (accountCode: string, misaAccountCode: string) => ({
      rowNo: 2,
      code: EEntryImportReminderCode.AccountNotInLookup,
      params: { accountCode, misaAccountCode },
    });
    // The table has no 334, gives another account for 331, and the same for 1121.
    const unknown = check({ misaDebitAccount: '334', debitAccount: '3388' });
    expect(unknown).toMatchObject({ asks: [], reminders: [reminder('3388', '334')] });
    const other = check({ debitAccount: '3388', creditAccount: '1121' });
    expect(other.reminders).toEqual([reminder('3388', '331')]);
    expect(check({ misaDebitAccount: null, debitAccount: '3388' }).reminders).toEqual([]);
  });
});

describe('entry import: one account on both sides (2h)', () => {
  const transfer = (over: TImportCells = {}): TImportCells => ({
    misaDebitAccount: '1121',
    debitParty: null,
    creditFundSource: null,
    ...over,
  });

  it('asks when both sides have the same party and the same fund source, or none', () => {
    const asked = {
      code: ASK.SameAccount,
      accountCode: '1121',
      suggestedCode: null,
      isAnswered: false,
    };
    const both = [
      { side: Debit, account: { code: '1121' } },
      { side: Credit, account: { code: '1121' } },
    ];
    expect(check(transfer()).asks).toMatchObject([{ ...asked, sides: both }]);
    const oneSource = { debitFundSource: 'VCB-MD', creditFundSource: 'VCB-MD' };
    expect(check(transfer(oneSource)).asks).toMatchObject([asked]);
  });

  it('takes a transfer between fund sources, and a debt passed on (S3)', () => {
    const banks = { debitFundSource: 'TCB-MD', creditFundSource: 'VCB-MD' };
    expect(check(transfer(banks)).asks).toEqual([]);
    const debt = { misaCreditAccount: '331', debitParty: 'DT00125', creditParty: 'NV012' };
    expect(check({ ...debt, creditFundSource: null }).asks).toEqual([]);
  });

  it('compares what the codes lead to: an old one, one merged, one that leads nowhere', () => {
    const debt = (debitParty: string, creditParty: string) =>
      check({ misaCreditAccount: '331', creditFundSource: null, debitParty, creditParty }).asks;
    expect(debt('DT00131', 'DT00125')).toHaveLength(1);
    expect(debt('DT00131', 'DT00132')).toHaveLength(1);
    expect(debt('DT00998', 'DT00999')).toEqual([]);
    expect(debt('DT00999', 'DT00999')).toHaveLength(1);
  });

  it('does not look at a cell the account has no box for', () => {
    const over = { misaDebitAccount: '515', misaCreditAccount: '515', creditFundSource: null };
    expect(check({ ...over, creditParty: 'DT00140' }).asks).toHaveLength(1);
  });

  it('is answered by another account on one side, not by the same one again', () => {
    const choose = (accountId: string) =>
      check(transfer(), { rows: [{ rowNo: 2, side: Debit, accountId }] });
    expect(accountsOf(choose('acc-5111'))).toEqual(['5111', '1121']);
    expect(choose('acc-5111').asks).toMatchObject([{ accountCode: '1121', isAnswered: true }]);
    expect(choose('acc-1121').asks).toMatchObject([{ isAnswered: false }]);
  });

  it('is raised by an account chosen for another question, and settled for that row', () => {
    const misaAccounts = [{ misaAccountCode: '6422', accountId: 'acc-1121' }];
    const over = transfer({ misaDebitAccount: '6422' });
    expect(check(over, { misaAccounts }).asks).toMatchObject([
      { code: ASK.MisaAccountUnmapped, isAnswered: true },
      { code: ASK.SameAccount, isAnswered: false },
    ]);
    const rows = [{ rowNo: 2, side: Credit, accountId: 'acc-1111' }];
    const settled = check(over, { misaAccounts, rows });
    expect(accountsOf(settled)).toEqual(['1121', '1111']);
    expect(settled.asks.every(({ isAnswered }) => isAnswered)).toBe(true);
  });

  it('is raised by an account chosen for that row alone too', () => {
    const rows = [{ rowNo: 2, side: Debit, accountId: 'acc-1121' }];
    const over = { debitParty: null, creditFundSource: null };
    expect(check(over, { rows }).asks).toMatchObject([
      { code: ASK.SameAccount, accountCode: '1121', isAnswered: false },
    ]);
  });
});

describe('entry import: who an amount is of (2n, 2o)', () => {
  it('takes a partner by its code, in small letters too, by an old one, or the one kept (S4)', () => {
    for (const debitParty of ['DT00125', 'dt00125', 'DT00131', 'DT00132']) {
      const line = lineOf(Debit, check({ debitParty }));
      expect(line).toMatchObject({ partnerId: 'id-DT00125', employeeId: null, marks: [] });
    }
  });

  it('takes an employee on an account that tracks partners', () => {
    const line = lineOf(Debit, check({ debitParty: 'NV012' }));
    expect(line).toMatchObject({ partnerId: null, employeeId: 'id-NV012', marks: [] });
  });

  it('marks an empty cell and a code nobody has', () => {
    expect(marksOf(check({ debitParty: null }))).toEqual([
      { side: Debit, code: MARK.PartyMissing, params: { accountCode: '331', side: Debit } },
    ]);
    const unknown = check({ debitParty: 'DT00999' });
    expect(marksOf(unknown)).toEqual([
      { side: Debit, code: MARK.PartyUnusable, params: { partyCode: 'DT00999' } },
    ]);
    expect(lineOf(Debit, unknown)).toMatchObject({ partnerId: null, employeeId: null });
  });

  it('takes an employee only on an account that asks for one, though it tracks partners', () => {
    const onPay = (debitParty: string | null) => check({ misaDebitAccount: '3341', debitParty });
    expect(lineOf(Debit, onPay('NV012'))).toMatchObject({ employeeId: 'id-NV012', marks: [] });
    expect(marksOf(onPay('DT00125'))).toEqual([
      { side: Debit, code: MARK.EmployeeRequired, params: { accountCode: '3341' } },
    ]);
    expect(marksOf(onPay(null))).toEqual([
      { side: Debit, code: MARK.EmployeeMissing, params: { accountCode: '3341', side: Debit } },
    ]);
  });
});

describe('entry import: the fund source of a side (2n, 2o)', () => {
  const marksFor = (over: TImportCells) => marksOf(check({ ...CLEAN, ...over }));

  it('marks an empty cell, a code not in use, and one of another account', () => {
    expect(marksFor({ creditFundSource: null })).toEqual([
      { side: Credit, code: MARK.FundSourceMissing, params: { accountCode: '1121', side: Credit } },
    ]);
    expect(marksFor({ creditFundSource: 'VCB-XX' })).toEqual([
      { side: Credit, code: MARK.FundSourceUnusable, params: { fundSourceCode: 'VCB-XX' } },
    ]);
    const params = { fundSourceCode: 'VCB-MD', accountCode: '1111' };
    expect(marksFor({ misaCreditAccount: '1111' })).toEqual([
      { side: Credit, code: MARK.FundSourceOfOtherAccount, params },
    ]);
  });

  it('marks one whose money is in another currency than the entry', () => {
    const over = { misaCreditAccount: '1122', creditFundSource: 'VCB-USD', foreignAmount: 100 };
    expect(marksFor({ ...over, currency: 'USD' })).toEqual([]);
    const params = {
      fundSourceCode: 'VCB-USD',
      fundSourceCurrency: 'USD',
      currencyCode: 'EUR',
    };
    expect(marksFor({ ...over, currency: 'EUR' })).toEqual([
      { side: Credit, code: MARK.FundSourceOfOtherCurrency, params },
    ]);
  });

  it('keeps the one of foreign cash whose currency is still to be filled in', () => {
    for (const currency of [null, 'VND', 'ABC']) {
      const over = { misaCreditAccount: '1122', creditFundSource: 'VCB-USD', currency };
      expect(lineOf(Credit, check({ ...CLEAN, ...over })).fundSourceId).toBe('id-VCB-USD');
    }
  });
});

describe('entry import: the department and the expense item of a row (2n, 2o)', () => {
  const cost = (over: TImportCells) =>
    check({ misaDebitAccount: '6427', debitParty: null, department: 'KT', ...over });

  it('gives them to the side whose account asks for them', () => {
    const row = cost({ expenseItem: 'thuê  văn phòng' });
    expect(lineOf(Debit, row)).toMatchObject({
      departmentId: 'id-KT',
      expenseItemId: 'id-CP-TVP',
      marks: [],
    });
    expect(lineOf(Credit, row)).toMatchObject({ departmentId: null, expenseItemId: null });
  });

  it('marks each of the two that is empty, and each that is not in use', () => {
    expect(marksOf(cost({ department: null }))).toEqual([
      { side: Debit, code: MARK.DepartmentMissing, params: { accountCode: '6427' } },
      { side: Debit, code: MARK.ExpenseItemMissing, params: { accountCode: '6427' } },
    ]);
    expect(marksOf(cost({ department: 'KTX', expenseItem: 'Thuê nhà' }))).toEqual([
      { side: Debit, code: MARK.DepartmentUnusable, params: { departmentCode: 'KTX' } },
      { side: Debit, code: MARK.ExpenseItemUnusable, params: { name: 'Thuê nhà' } },
    ]);
  });

  it('takes an expense item on the cost of a project, and does not ask for one there', () => {
    const project = { debitAccount: '621', department: null };
    expect(marksOf(cost(project))).toEqual([]);
    const named = cost({ ...project, expenseItem: 'Thuê văn phòng' });
    expect(lineOf(Debit, named)).toMatchObject({ expenseItemId: 'id-CP-TVP' });
    expect(marksOf(cost({ ...project, expenseItem: 'Thuê nhà' }))).toMatchObject([
      { code: MARK.ExpenseItemUnusable },
    ]);
  });
});

describe('entry import: a cell both sides take (1426-q5)', () => {
  const { DepartmentOnBothSides, ExpenseItemOnBothSides } = EEntryImportReminderCode;
  const moved = (over: TImportCells = {}) =>
    check({
      debitAccount: '6427',
      creditAccount: '6421',
      misaDebitAccount: null,
      misaCreditAccount: null,
      debitParty: null,
      creditFundSource: null,
      department: 'KT',
      expenseItem: 'Thuê văn phòng',
      ...over,
    });

  it('fills the boxes of both, and reminds of it', () => {
    const row = moved();
    expect(row.lines.map(({ departmentId }) => departmentId)).toEqual(['id-KT', 'id-KT']);
    // 6421 takes no expense item.
    expect(row.reminders).toEqual([
      {
        rowNo: 2,
        code: DepartmentOnBothSides,
        params: { debitAccountCode: '6427', creditAccountCode: '6421', departmentCode: 'KT' },
      },
    ]);
  });

  it('says the same of an expense item, by its name', () => {
    const row = moved({ debitAccount: '6427', creditAccount: '621', department: null });
    expect(row.reminders).toEqual([
      {
        rowNo: 2,
        code: ExpenseItemOnBothSides,
        params: { debitAccountCode: '6427', creditAccountCode: '621', name: 'Thuê văn phòng' },
      },
    ]);
  });

  it('says nothing of a code neither side was given', () => {
    expect(moved({ department: 'KTX' }).reminders).toEqual([]);
  });
});

describe('entry import: the currency of a row (2p)', () => {
  const inCurrency = (over: TImportCells) =>
    check({ ...CLEAN, misaCreditAccount: '1122', creditFundSource: 'VCB-USD', ...over });

  it('gives the foreign amount to the sides that take one', () => {
    const row = inCurrency({ currency: 'USD', foreignAmount: '1.000,50' });
    expect(row.currencyCode).toBe('USD');
    expect(lineOf(Debit, row).foreignAmount).toBeNull();
    expect(lineOf(Credit, row).foreignAmount).toBe('1000.5');
    // 1121 holds dong, whatever its own box says.
    const dong = check({ currency: 'USD', foreignAmount: 1000 });
    expect(dong.lines.map(({ foreignAmount }) => foreignAmount)).toEqual(['1000', null]);
  });

  it('reads an empty foreign amount as 0', () => {
    expect(lineOf(Credit, inCurrency({ currency: 'USD' })).foreignAmount).toBe('0');
  });

  it('marks foreign cash without a currency, and in dong', () => {
    const params = { accountCode: '1122' };
    expect(marksOf(inCurrency({}))).toEqual([{ side: Credit, code: MARK.CurrencyMissing, params }]);
    expect(marksOf(inCurrency({ currency: 'VND' }))).toEqual([
      { side: Credit, code: MARK.CurrencyIsDong, params },
    ]);
  });

  it('writes an entry in a currency not in use in dong', () => {
    const row = inCurrency({ currency: 'ABC', foreignAmount: 1000 });
    expect(row.currencyCode).toBe('VND');
    expect(lineOf(Credit, row)).toMatchObject({ foreignAmount: null, marks: [] });
  });
});

describe('entry import: the due date of a row (2r)', () => {
  it('goes to every side whose account has one', () => {
    const row = check({ dueDate: '09/08/2025' });
    expect(row.lines.map(({ dueDate }) => dueDate)).toEqual(['2025-08-09', null]);
    const both = check({
      dueDate: '09/08/2025',
      misaCreditAccount: '131',
      creditParty: 'DT00140',
      creditFundSource: null,
    });
    expect(both.lines.map(({ dueDate }) => dueDate)).toEqual(['2025-08-09', '2025-08-09']);
  });

  it('marks one that is no day, and one before the document date', () => {
    expect(marksOf(check({ dueDate: 'cuối tháng' }))).toEqual([
      { side: Debit, code: MARK.DueDateInvalid, params: {} },
    ]);
    const early = check({ dueDate: '01/07/2025' });
    expect(marksOf(early)).toEqual([
      {
        side: Debit,
        code: MARK.DueDateBeforeDocumentDate,
        params: { dueDate: '2025-07-01', documentDate: '2025-07-05' },
      },
    ]);
    expect(lineOf(Debit, early).dueDate).toBeNull();
    expect(marksOf(check({ dueDate: '05/07/2025' }))).toEqual([]);
  });
});

describe('entry import: what a row says in a box nothing uses', () => {
  const unusedOf = (over: TImportCells, choices: Partial<IEntryImportChoices> = {}) =>
    check({ ...CLEAN, ...over }, choices).unused;

  it('names the cell and the accounts that have no such box', () => {
    expect(
      unusedOf({
        debitParty: 'DT00125',
        debitFundSource: 'VCB-MD',
        creditParty: 'DT00140',
        department: 'KT',
        expenseItem: 'Thuê văn phòng',
        dueDate: '09/08/2025',
        foreignAmount: '1.000,00',
      }),
    ).toEqual([
      { column: EEntryImportColumn.DebitParty, accountCodes: ['5111'], value: 'DT00125' },
      { column: EEntryImportColumn.CreditParty, accountCodes: ['1121'], value: 'DT00140' },
      { column: EEntryImportColumn.DebitFundSource, accountCodes: ['5111'], value: 'VCB-MD' },
      { column: EEntryImportColumn.Department, accountCodes: ['5111', '1121'], value: 'KT' },
      {
        column: EEntryImportColumn.ExpenseItem,
        accountCodes: ['5111', '1121'],
        value: 'Thuê văn phòng',
      },
      { column: EEntryImportColumn.DueDate, accountCodes: ['5111', '1121'], value: '09/08/2025' },
      { column: EEntryImportColumn.ForeignAmount, accountCodes: [], value: '1.000,00' },
    ]);
  });

  it('says nothing of a foreign amount of 0 in dong, and tells the accounts in a currency', () => {
    expect(unusedOf({ foreignAmount: '0,00' })).toEqual([]);
    expect(unusedOf({ foreignAmount: 100, currency: 'USD' })).toEqual([
      { column: EEntryImportColumn.ForeignAmount, accountCodes: ['5111', '1121'], value: '100' },
    ]);
  });

  it('waits for the account of a side that may use the cell', () => {
    const asked = { misaDebitAccount: '6422', department: 'KT', debitParty: 'DT00125' };
    expect(unusedOf(asked)).toEqual([]);
    const choose = (accountId: string) =>
      unusedOf(asked, { misaAccounts: [{ misaAccountCode: '6422', accountId }] });
    expect(choose('acc-6421')).toMatchObject([{ column: EEntryImportColumn.DebitParty }]);
    expect(choose('acc-331')).toMatchObject([{ column: EEntryImportColumn.Department }]);
  });
});
