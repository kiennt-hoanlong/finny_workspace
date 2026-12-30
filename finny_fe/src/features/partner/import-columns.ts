import {
  EPartnerImportColumn,
  PARTNER_ADDRESS_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  PARTNER_BANK_BRANCH_MAX_LENGTH,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CONTACT_NAME_MAX_LENGTH,
  PARTNER_EMAIL_MAX_LENGTH,
  PARTNER_IDENTITY_NO_MAX_LENGTH,
  PARTNER_IMPORT_MAX_FILE_BYTES,
  PARTNER_NAME_MAX_LENGTH,
  PARTNER_NOTE_MAX_LENGTH,
  PARTNER_PHONE_MAX_LENGTH,
  PARTNER_SHORT_NAME_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
} from '@finny/shared';

/**
 * The partner import file (FIN-03 UC 4.6). The column keys and the limits come from
 * `@finny/shared`, which the import API reads too; this file adds what only the template needs.
 */

const BYTES_PER_MEGABYTE = 1024 * 1024;

export const toMegabytes = (bytes: number): number => bytes / BYTES_PER_MEGABYTE;

/** UC 4.6 2b names the size limit in megabytes. */
export const PARTNER_IMPORT_MAX_FILE_MEGABYTES = toMegabytes(PARTNER_IMPORT_MAX_FILE_BYTES);

/** The header row is looked for this far down: a title above the table does not hide it. */
export const PARTNER_IMPORT_HEADER_SCAN_ROWS = 10;

/** The only kind of file the import takes (UC 4.6 2a): `.csv` and `.xls` are not. */
export const PARTNER_IMPORT_FILE_EXTENSION = /\.xlsx$/i;

interface IPartnerImportColumn {
  /** Name of the field in the row sent to the API, and of the header text in the locale files. */
  key: EPartnerImportColumn;
  /** Every row fills it in: the template marks its header with a star. */
  isRequired: boolean;
  /** Column width in the template, in characters. */
  width: number;
  /** The most characters the API takes, for a column of free text: the guide sheet names it. */
  maxLength?: number;
  /**
   * A code or a number written with digits, kept as text: Excel holds `0101234567` typed in a
   * number cell as 101234567, so such a cell has lost its leading zeros.
   */
  isDigitText?: boolean;
}

/**
 * Columns of the template, in the order of the file and of `EPartnerImportColumn`: table 4.2
 * without fields 9, 10 and 17, then the four columns of one bank account (QT-28 c).
 *
 * The header texts (`import.column.*` in the locale files) are part of the file format: a file
 * is matched to these columns by its header row. Rewording one makes files written before lose
 * that column.
 */
export const PARTNER_IMPORT_COLUMNS = [
  {
    key: EPartnerImportColumn.Code,
    isRequired: false,
    width: 16,
    maxLength: PARTNER_CODE_MAX_LENGTH,
    isDigitText: true,
  },
  {
    key: EPartnerImportColumn.Name,
    isRequired: true,
    width: 40,
    maxLength: PARTNER_NAME_MAX_LENGTH,
  },
  {
    key: EPartnerImportColumn.ShortName,
    isRequired: false,
    width: 20,
    maxLength: PARTNER_SHORT_NAME_MAX_LENGTH,
  },
  { key: EPartnerImportColumn.Kind, isRequired: true, width: 16 },
  { key: EPartnerImportColumn.IsForeign, isRequired: false, width: 12 },
  {
    key: EPartnerImportColumn.TaxCode,
    isRequired: false,
    width: 18,
    maxLength: PARTNER_TAX_CODE_MAX_LENGTH,
    isDigitText: true,
  },
  { key: EPartnerImportColumn.IsCustomer, isRequired: false, width: 16 },
  { key: EPartnerImportColumn.IsSupplier, isRequired: false, width: 18 },
  {
    key: EPartnerImportColumn.Address,
    isRequired: false,
    width: 40,
    maxLength: PARTNER_ADDRESS_MAX_LENGTH,
  },
  {
    key: EPartnerImportColumn.Email,
    isRequired: false,
    width: 28,
    maxLength: PARTNER_EMAIL_MAX_LENGTH,
  },
  {
    key: EPartnerImportColumn.Phone,
    isRequired: false,
    width: 18,
    maxLength: PARTNER_PHONE_MAX_LENGTH,
    isDigitText: true,
  },
  {
    key: EPartnerImportColumn.ContactName,
    isRequired: false,
    width: 24,
    maxLength: PARTNER_CONTACT_NAME_MAX_LENGTH,
  },
  { key: EPartnerImportColumn.ReceivableCreditDays, isRequired: false, width: 16 },
  { key: EPartnerImportColumn.PayableCreditDays, isRequired: false, width: 16 },
  {
    key: EPartnerImportColumn.IdentityNo,
    isRequired: false,
    width: 18,
    maxLength: PARTNER_IDENTITY_NO_MAX_LENGTH,
    isDigitText: true,
  },
  { key: EPartnerImportColumn.GroupCodes, isRequired: false, width: 18 },
  {
    key: EPartnerImportColumn.Note,
    isRequired: false,
    width: 32,
    maxLength: PARTNER_NOTE_MAX_LENGTH,
  },
  { key: EPartnerImportColumn.BankShortName, isRequired: false, width: 16 },
  { key: EPartnerImportColumn.BankAccountNo, isRequired: false, width: 20, isDigitText: true },
  {
    key: EPartnerImportColumn.BankAccountHolder,
    isRequired: false,
    width: 28,
    maxLength: PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  },
  {
    key: EPartnerImportColumn.BankBranch,
    isRequired: false,
    width: 20,
    maxLength: PARTNER_BANK_BRANCH_MAX_LENGTH,
  },
] as const satisfies readonly IPartnerImportColumn[];

/**
 * A file without one of these columns is not the template (UC 4.6 step 1, 2a). A row may still
 * leave its code or its tax code empty, so having the column is not the same as filling it in.
 */
export const PARTNER_IMPORT_FILE_COLUMNS: readonly EPartnerImportColumn[] = [
  EPartnerImportColumn.Code,
  EPartnerImportColumn.Name,
  EPartnerImportColumn.Kind,
  EPartnerImportColumn.IsCustomer,
  EPartnerImportColumn.IsSupplier,
  EPartnerImportColumn.TaxCode,
];

export const getPartnerImportColumnLabelKey = (key: EPartnerImportColumn): string =>
  `import.column.${key}`;

const MAX_LENGTHS: ReadonlyMap<EPartnerImportColumn, number> = new Map(
  PARTNER_IMPORT_COLUMNS.flatMap((column): [EPartnerImportColumn, number][] =>
    'maxLength' in column ? [[column.key, column.maxLength]] : [],
  ),
);

/** The most characters a column of free text takes, `undefined` for the others. */
export const getPartnerImportColumnMaxLength = (key: EPartnerImportColumn): number | undefined =>
  MAX_LENGTHS.get(key);

/** The columns of codes and numbers written with digits (`isDigitText`). */
export const PARTNER_IMPORT_DIGIT_COLUMNS: ReadonlySet<EPartnerImportColumn> = new Set(
  PARTNER_IMPORT_COLUMNS.flatMap((column) => ('isDigitText' in column ? [column.key] : [])),
);
