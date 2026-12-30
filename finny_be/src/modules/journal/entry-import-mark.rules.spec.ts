import { EJournalEntryStatus } from '@finny/shared';
import { EntryImportMarkCode } from '@prisma/client';
import { account } from '../../testing/journal-issue.fixtures';
import {
  blocksPosting,
  canDismissMark,
  IMarkedEntry,
  IMarkedLine,
  isMarkStanding,
  ISavedImportMark,
} from './entry-import-mark.rules';

const M = EntryImportMarkCode;

const ENTRY: IMarkedEntry = {
  status: EJournalEntryStatus.Draft,
  currencyCode: 'VND',
  documentTypeId: 'type-1',
};

const EMPTY_LINE: Omit<IMarkedLine, 'account'> = {
  partnerId: null,
  employeeId: null,
  fundSourceId: null,
  departmentId: null,
  expenseItemId: null,
  dueDate: null,
};

const ACCOUNTS = {
  '331': account('331', { tracksPartner: true }),
  '141': account('141', { requiresEmployee: true }),
  '1122': account('1122', { requiresCashSource: true }),
  '6421': account('6421', { requiresDepartment: true }),
  '6427': account('6427', { requiresExpenseItem: true }),
  '632': account('632'),
  '515': account('515'),
};

const markOf = (
  code: EntryImportMarkCode,
  {
    accountCode = null,
    params = {},
    ...line
  }: { accountCode?: keyof typeof ACCOUNTS | null; params?: ISavedImportMark['params'] } & Partial<
    Omit<IMarkedLine, 'account'>
  > = {},
): ISavedImportMark => ({
  code,
  params,
  line: accountCode === null ? null : { ...EMPTY_LINE, ...line, account: ACCOUNTS[accountCode] },
  dismissedAt: null,
});

describe('entry import: whether a mark still holds for its draft', () => {
  it.each([
    [M.PARTY_UNUSABLE, '331', { partyCode: 'DT00999' }, { partnerId: 'p' }],
    [M.PARTY_UNUSABLE, '331', { partyCode: 'DT00999' }, { employeeId: 'e' }],
    [M.EMPLOYEE_REQUIRED, '141', { accountCode: '141' }, { employeeId: 'e' }],
    [M.FUND_SOURCE_UNUSABLE, '1122', { fundSourceCode: 'X' }, { fundSourceId: 'f' }],
    [
      M.FUND_SOURCE_OF_OTHER_ACCOUNT,
      '1122',
      { fundSourceCode: 'VCB-MD', accountCode: '1122' },
      { fundSourceId: 'f' },
    ],
    [
      M.FUND_SOURCE_OF_OTHER_CURRENCY,
      '1122',
      { fundSourceCode: 'VCB-USD', fundSourceCurrency: 'USD', currencyCode: 'VND' },
      { fundSourceId: 'f' },
    ],
    [M.DEPARTMENT_UNUSABLE, '6421', { departmentCode: 'X' }, { departmentId: 'd' }],
    [M.EXPENSE_ITEM_UNUSABLE, '6427', { name: 'X' }, { expenseItemId: 'i' }],
    [M.EXPENSE_ITEM_UNUSABLE, '632', { name: 'X' }, { expenseItemId: 'i' }],
    [M.DUE_DATE_INVALID, '331', {}, { dueDate: new Date() }],
    [M.DUE_DATE_BEFORE_DOCUMENT_DATE, '331', {}, { dueDate: new Date() }],
  ] as const)('%s on %s: until its box is filled', (code, accountCode, params, filled) => {
    expect(isMarkStanding(markOf(code, { accountCode, params }), ENTRY)).toBe(true);
    expect(isMarkStanding(markOf(code, { accountCode, params, ...filled }), ENTRY)).toBe(false);
  });

  it.each([
    [M.PARTY_UNUSABLE, {}],
    [M.EMPLOYEE_REQUIRED, { accountCode: '141' }],
    [M.FUND_SOURCE_UNUSABLE, {}],
    [M.DEPARTMENT_UNUSABLE, {}],
    [M.EXPENSE_ITEM_UNUSABLE, {}],
    [M.DUE_DATE_INVALID, {}],
  ] as const)('%s: not once its line is on an account without that box', (code, params) => {
    expect(isMarkStanding(markOf(code, { accountCode: '515', params }), ENTRY)).toBe(false);
  });

  it('says nothing of an account the line has left', () => {
    const mark = markOf(M.FUND_SOURCE_OF_OTHER_ACCOUNT, {
      accountCode: '1122',
      params: { fundSourceCode: 'VCB-MD', accountCode: '1112' },
    });
    expect(isMarkStanding(mark, ENTRY)).toBe(false);
  });

  it('is about the type and the currency of the entry', () => {
    const type = markOf(M.VOUCHER_TYPE_UNUSABLE, { params: { name: 'Phiếu xuất' } });
    expect(isMarkStanding(type, { ...ENTRY, documentTypeId: null })).toBe(true);
    expect(isMarkStanding(type, ENTRY)).toBe(false);
    const currency = markOf(M.CURRENCY_UNUSABLE, { params: { currencyCode: 'XYZ' } });
    expect(isMarkStanding(currency, ENTRY)).toBe(true);
    expect(isMarkStanding(currency, { ...ENTRY, currencyCode: 'USD' })).toBe(false);
  });

  it('is over with the draft, and once it is dismissed', () => {
    const mark = markOf(M.CURRENCY_UNUSABLE);
    expect(isMarkStanding(mark, { ...ENTRY, status: EJournalEntryStatus.Posted })).toBe(false);
    expect(isMarkStanding({ ...mark, dismissedAt: new Date() }, ENTRY)).toBe(false);
  });
});

describe('entry import: what a mark lets do', () => {
  it('keeps the entry from being posted, but for a due date', () => {
    const passing = Object.values(M).filter((code) => !blocksPosting({ code }));
    expect(passing).toEqual([M.DUE_DATE_INVALID, M.DUE_DATE_BEFORE_DOCUMENT_DATE]);
  });

  it('can be dismissed where the draft may be complete without it', () => {
    expect(canDismissMark(markOf(M.CURRENCY_UNUSABLE))).toBe(true);
    expect(canDismissMark(markOf(M.EXPENSE_ITEM_UNUSABLE, { accountCode: '632' }))).toBe(true);
    // This account asks for one: only a value ends it.
    expect(canDismissMark(markOf(M.EXPENSE_ITEM_UNUSABLE, { accountCode: '6427' }))).toBe(false);
    expect(canDismissMark(markOf(M.PARTY_UNUSABLE, { accountCode: '331' }))).toBe(false);
    expect(canDismissMark(markOf(M.VOUCHER_TYPE_UNUSABLE))).toBe(false);
  });
});
