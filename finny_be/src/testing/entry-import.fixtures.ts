/**
 * What the specs of the catch-up entry import (FIN-13 UC 4.17) read a file from: the payment
 * PC00001 of Mindra, and rows that differ from it.
 */
import {
  EAccountDueDateSource,
  EAccountPostingBlock,
  EEntryImportColumn,
  ENTRY_IMPORT_TEMPLATE_COLUMNS,
  foldSearchText,
  IEntryImportChoices,
} from '@finny/shared';
import { CashSourceStatus } from '@prisma/client';
import {
  IEntryImportCatalogues,
  voucherTypeKeyOf,
} from '../modules/journal/entry-import-document.rules';
import { IEntryImportCalendar } from '../modules/journal/entry-import-fault.rules';
import { IEntryImportRow, readEntryImportRows } from '../modules/journal/entry-import-file.rules';
import type { IPostingAccount, IPostingPeriod } from '../modules/journal/ledger-catalog.service';
import {
  EMisaLookupMiss,
  TMisaLookupResult,
} from '../modules/misa-accounts/misa-account-lookup.rules';
import { IWorkbookSheet, TWorkbookCell } from '../storage/workbook-reader';
import { account } from './journal-issue.fixtures';

export type TImportCells = Partial<Record<EEntryImportColumn, TWorkbookCell>>;

export const IMPORT_HEADER = ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ header }) => header);

/** Row 2 of the example of the use case: 20 million paid to DT00125 from VCB-MD. */
const PC00001: TImportCells = {
  documentDate: '05/07/2025',
  documentNumber: 'PC00001',
  voucherType: 'Phiếu chi',
  description: 'Trả tiền hàng tháng 7',
  misaDebitAccount: '331',
  misaCreditAccount: '1121',
  amount: 20_000_000,
  debitParty: 'DT00125',
  creditFundSource: 'VCB-MD',
};

/** The cells of a row in the order of the template. */
export const importCells = (over: TImportCells = {}): TWorkbookCell[] =>
  ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ column }) => ({ ...PC00001, ...over })[column] ?? null);

export const importSheet = (rows: TWorkbookCell[][], name = 'Sheet1'): IWorkbookSheet => ({
  name,
  filledRowCount: rows.filter((cells) => cells.some((cell) => cell !== null)).length,
  rows,
});

/** The rows of a file under the header of the template, the first of them row 2 of Excel. */
export const importRows = (...rows: TImportCells[]): IEntryImportRow[] => {
  const file = readEntryImportRows([importSheet([IMPORT_HEADER, ...rows.map(importCells)])]);
  if (file.rows === null) throw new Error(`the rows are refused: ${file.issue.code}`);
  return file.rows;
};

const period = (month: string, lastDay: string, isOpen: boolean): IPostingPeriod => {
  const year = Number(month.slice(0, 4));
  return {
    id: `period-${month}`,
    startDate: `${month}-01`,
    endDate: `${month}-${lastDay}`,
    isOpen,
    fiscalYear: {
      id: `year-${year}`,
      year,
      endDate: `${year}-12-31`,
      isOpen: true,
      statementsIssuedOn: null,
    },
  };
};

/** A company on Finny since July 2025: December 2025 is locked, March 2026 not declared. */
export const IMPORT_CALENDAR: IEntryImportCalendar = {
  range: { from: '2025-07-01', to: '2026-12-31' },
  periods: [
    period('2025-06', '30', false),
    period('2025-07', '31', true),
    period('2025-08', '31', true),
    period('2025-12', '31', false),
    period('2026-01', '31', true),
    period('2026-12', '31', true),
  ],
};

const { NotLeaf, Inactive } = EAccountPostingBlock;
const { PaymentTermReceivable, PaymentTermPayable, PaymentTermManual } = EAccountDueDateSource;

const CASH = { requiresCashSource: true, tracksForeignCurrency: true };

/** The accounts the specs use, as the seed has them, with a few no line may be written to. */
const ACCOUNTS = [
  account('111', { ...CASH, block: NotLeaf, substituteCode: '1111' }),
  account('112', { ...CASH, block: NotLeaf, substituteCode: '1121' }),
  account('1111', CASH),
  account('1121', { ...CASH, parentIds: ['acc-112'] }),
  account('1122', { ...CASH, parentIds: ['acc-112'], isForeignMonetaryItem: true }),
  account('131', {
    tracksPartner: true,
    tracksForeignCurrency: true,
    dueDateSource: PaymentTermReceivable,
  }),
  account('141', { requiresEmployee: true }),
  account('331', {
    tracksPartner: true,
    tracksForeignCurrency: true,
    dueDateSource: PaymentTermPayable,
  }),
  account('333', { block: NotLeaf, substituteCode: '33311' }),
  account('33311'),
  account('3341', { requiresEmployee: true, tracksPartner: true }),
  account('3388', { tracksPartner: true, dueDateSource: PaymentTermManual }),
  account('5111'),
  account('515'),
  account('621', { requiresProject: true }),
  account('6421', { requiresDepartment: true }),
  account('6427', { requiresDepartment: true, requiresExpenseItem: true }),
  account('6418', { block: Inactive }),
  account('64171'),
];

const byCode = <TRow extends { code: string }>(...rows: TRow[]): Map<string, TRow> =>
  new Map(rows.map((row) => [row.code, row]));

const coded = (code: string) => ({ id: `id-${code}`, code });

const DT00125 = coded('DT00125');

const fundSource = (code: string, accountCode: string, currencyCode: string) => ({
  ...coded(code),
  accountId: `acc-${accountCode}`,
  currencyCode,
  status: CashSourceStatus.ACTIVE,
});

const mapped = (code: string): TMisaLookupResult => ({
  account: { id: `acc-${code}`, code, name: code },
  miss: null,
});

export const IMPORT_CATALOGUES: IEntryImportCatalogues = {
  ...IMPORT_CALENDAR,
  accounts: new Map(ACCOUNTS.map((each): [string, IPostingAccount] => [each.id, each])),
  accountsByCode: byCode(...ACCOUNTS),
  lookup: new Map<string, TMisaLookupResult>([
    ...['1111', '1121', '1122', '131', '141', '331', '33311', '3341', '3388', '5111', '515'].map(
      (code): [string, TMisaLookupResult] => [code, mapped(code)],
    ),
    ['6421', mapped('6421')],
    ['6427', mapped('6427')],
    // The number means something else in the old books.
    ['6422', { account: null, miss: EMisaLookupMiss.NoAccount }],
    ['6418', { account: null, miss: EMisaLookupMiss.Inactive }],
    ['9999', { account: null, miss: EMisaLookupMiss.CodeUnknown }],
  ]),
  partners: new Map([
    ...byCode(DT00125, coded('DT00140')),
    // An old code of DT00125, and a partner merged into it.
    ['DT00131', DT00125],
    ['DT00132', DT00125],
  ]),
  employees: byCode(coded('NV012')),
  fundSources: byCode(
    fundSource('VCB-MD', '1121', 'VND'),
    fundSource('TCB-MD', '1121', 'VND'),
    fundSource('VCB-USD', '1122', 'USD'),
    fundSource('QUY-MD', '1111', 'VND'),
  ),
  departments: byCode(coded('KT')),
  expenseItems: new Map([[foldSearchText('Thuê văn phòng'), coded('CP-TVP')]]),
  currencies: new Set(['VND', 'USD', 'EUR']),
  voucherTypes: new Map(
    ['Phiếu chi', 'Phiếu thu', 'Giấy báo Nợ'].map((name) => [
      voucherTypeKeyOf(name),
      { id: `type-${name}`, name },
    ]),
  ),
};

/** The choices of "màn hình kiểm": none but those given. */
export const importChoices = (made: Partial<IEntryImportChoices> = {}): IEntryImportChoices => ({
  misaAccounts: [],
  accounts: [],
  rows: [],
  merges: [],
  isLookupSaved: true,
  ...made,
});
