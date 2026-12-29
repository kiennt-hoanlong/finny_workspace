import {
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerKind,
  EPartnerTaxCodeProblem,
  IPartnerImportRowReasonDetail,
  normalizeBankAccountNo,
  normalizeEmail,
  normalizeIdentityNo,
  normalizePartnerCode,
  normalizeTaxCode,
  parsePartnerImportFlag,
  parsePartnerImportKind,
  PARTNER_ADDRESS_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_NO_PATTERN,
  PARTNER_BANK_BRANCH_MAX_LENGTH,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CODE_PATTERN,
  PARTNER_CONTACT_NAME_MAX_LENGTH,
  PARTNER_CREDIT_DAYS_MAX,
  PARTNER_EMAIL_MAX_LENGTH,
  PARTNER_GROUPS_MAX,
  PARTNER_IDENTITY_NO_MAX_LENGTH,
  PARTNER_IDENTITY_NO_PATTERN,
  PARTNER_NAME_MAX_LENGTH,
  PARTNER_NOTE_MAX_LENGTH,
  PARTNER_PHONE_MAX_LENGTH,
  PARTNER_SHORT_NAME_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
  partnerTaxCodeProblem,
  TPartnerImportCells,
} from '@finny/shared';
import { isEmail } from 'class-validator';

/** What a row is checked against: the catalogues, read once for an import. */
export interface IImportCatalogues {
  /** By short name in lower case (QT-28 c: "Vietcombank"). */
  banks: ReadonlyMap<string, string>;
  /** By code as the catalogue writes it (QT-35 d). */
  groups: ReadonlyMap<string, { id: string; isActive: boolean }>;
}

export interface IImportBankAccount {
  bankId: string;
  accountNo: string;
  accountHolder: string;
  branch: string | null;
}

/** A row that passed the checks of UC 4.6 step 4a: the partner it would create. */
export interface IImportEntry {
  /** `null`: the partner is given a code when it is created (QT-02). */
  code: string | null;
  name: string;
  shortName: string | null;
  kind: EPartnerKind;
  isForeign: boolean;
  taxCode: string | null;
  isCustomer: boolean;
  isSupplier: boolean;
  address: string | null;
  email: string | null;
  phone: string | null;
  contactName: string | null;
  receivableCreditDays: number | null;
  payableCreditDays: number | null;
  /** Kept for an individual only. */
  identityNo: string | null;
  note: string | null;
  groupIds: string[];
  bankAccount: IImportBankAccount | null;
}

export type TImportRowCheck =
  | { entry: IImportEntry; reason?: never }
  | { entry?: never; reason: IPartnerImportRowReasonDetail };

/** A cell's text, trimmed; `null` when it is empty. */
const textOf = (cells: TPartnerImportCells, column: EPartnerImportColumn): string | null => {
  const text = cells[column]?.trim() ?? '';
  return text === '' ? null : text;
};

/** Thrown inside `checkImportRow` to stop at the first fault, in the order of the columns. */
class RowFault extends Error {
  constructor(readonly reason: IPartnerImportRowReasonDetail) {
    super(reason.code);
  }
}

const fault = (
  code: EPartnerImportRowReason,
  column: EPartnerImportColumn | null = null,
  value: string | null = null,
): RowFault => new RowFault({ code, column, value });

const limited = (
  cells: TPartnerImportCells,
  column: EPartnerImportColumn,
  maxLength: number,
): string | null => {
  const text = textOf(cells, column);
  if (text !== null && text.length > maxLength) {
    throw fault(EPartnerImportRowReason.TooLong, column);
  }
  return text;
};

const required = (
  cells: TPartnerImportCells,
  column: EPartnerImportColumn,
  maxLength: number,
): string => {
  const text = limited(cells, column, maxLength);
  if (text === null) {
    throw fault(EPartnerImportRowReason.Required, column);
  }
  return text;
};

const flag = (cells: TPartnerImportCells, column: EPartnerImportColumn): boolean => {
  const value = parsePartnerImportFlag(cells[column]);
  if (value === null) {
    throw fault(EPartnerImportRowReason.InvalidValue, column);
  }
  return value;
};

const creditDays = (cells: TPartnerImportCells, column: EPartnerImportColumn): number | null => {
  const text = textOf(cells, column);
  if (text === null) {
    return null;
  }
  const days = /^\d{1,4}$/.test(text) ? Number(text) : Number.NaN;
  if (!(days <= PARTNER_CREDIT_DAYS_MAX)) {
    throw fault(EPartnerImportRowReason.InvalidValue, column);
  }
  return days;
};

const readCode = (cells: TPartnerImportCells): string | null => {
  const text = textOf(cells, EPartnerImportColumn.Code);
  if (text === null) {
    return null;
  }
  const code = normalizePartnerCode(text);
  if (code.length > PARTNER_CODE_MAX_LENGTH) {
    throw fault(EPartnerImportRowReason.CodeTooLong, EPartnerImportColumn.Code);
  }
  if (!PARTNER_CODE_PATTERN.test(code)) {
    throw fault(EPartnerImportRowReason.InvalidValue, EPartnerImportColumn.Code);
  }
  return code;
};

const readKind = (cells: TPartnerImportCells): EPartnerKind => {
  if (textOf(cells, EPartnerImportColumn.Kind) === null) {
    throw fault(EPartnerImportRowReason.Required, EPartnerImportColumn.Kind);
  }
  const kind = parsePartnerImportKind(cells[EPartnerImportColumn.Kind]);
  if (kind === null) {
    throw fault(EPartnerImportRowReason.InvalidValue, EPartnerImportColumn.Kind);
  }
  return kind;
};

/** QT-04, as the partner form checks it (UC 4.2 step 5). */
const readTaxCode = (
  cells: TPartnerImportCells,
  kind: EPartnerKind,
  isForeign: boolean,
): string | null => {
  const text = textOf(cells, EPartnerImportColumn.TaxCode);
  const taxCode = text === null ? null : normalizeTaxCode(text);
  if (taxCode !== null && taxCode.length > PARTNER_TAX_CODE_MAX_LENGTH) {
    throw fault(EPartnerImportRowReason.TooLong, EPartnerImportColumn.TaxCode);
  }
  const problem = partnerTaxCodeProblem({ kind, isForeign, taxCode });
  if (problem === EPartnerTaxCodeProblem.Required) {
    throw fault(EPartnerImportRowReason.Required, EPartnerImportColumn.TaxCode);
  }
  if (problem === EPartnerTaxCodeProblem.Invalid) {
    throw fault(EPartnerImportRowReason.InvalidTaxCode, EPartnerImportColumn.TaxCode);
  }
  return taxCode;
};

const readEmail = (cells: TPartnerImportCells): string | null => {
  const text = limited(cells, EPartnerImportColumn.Email, PARTNER_EMAIL_MAX_LENGTH);
  if (text === null) {
    return null;
  }
  const email = normalizeEmail(text);
  // As the form takes it (`EmailField`): the length is the one checked above.
  if (!isEmail(email, { ignore_max_length: true })) {
    throw fault(EPartnerImportRowReason.InvalidValue, EPartnerImportColumn.Email);
  }
  return email;
};

/** Table 4.2 field 16: an organization's ID number is not kept, so it is not checked either. */
const readIdentityNo = (cells: TPartnerImportCells, kind: EPartnerKind): string | null => {
  const text = textOf(cells, EPartnerImportColumn.IdentityNo);
  if (text === null || kind !== EPartnerKind.Individual) {
    return null;
  }
  const identityNo = normalizeIdentityNo(text);
  if (identityNo.length > PARTNER_IDENTITY_NO_MAX_LENGTH) {
    throw fault(EPartnerImportRowReason.TooLong, EPartnerImportColumn.IdentityNo);
  }
  if (!PARTNER_IDENTITY_NO_PATTERN.test(identityNo)) {
    throw fault(EPartnerImportRowReason.InvalidValue, EPartnerImportColumn.IdentityNo);
  }
  return identityNo;
};

/**
 * QT-35 d, e: codes separated by commas, each counted once, empty pieces left out. A code is
 * matched in its stored form, trimmed and in upper case, so `ncc-vt` is the group NCC-VT (Q13). An
 * inactive group keeps its partners but takes no new one.
 */
export const splitGroupCodes = (text: string | undefined): string[] => [
  ...new Set(
    (text ?? '')
      .split(',')
      .map(normalizePartnerCode)
      .filter((code) => code !== ''),
  ),
];

const readGroups = (cells: TPartnerImportCells, catalogues: IImportCatalogues): string[] => {
  const codes = splitGroupCodes(cells[EPartnerImportColumn.GroupCodes]);
  if (codes.length > PARTNER_GROUPS_MAX) {
    throw fault(EPartnerImportRowReason.TooManyGroups, EPartnerImportColumn.GroupCodes);
  }
  return codes.map((code) => {
    const group = catalogues.groups.get(code);
    if (!group) {
      throw fault(EPartnerImportRowReason.GroupNotFound, EPartnerImportColumn.GroupCodes, code);
    }
    if (!group.isActive) {
      throw fault(EPartnerImportRowReason.GroupInactive, EPartnerImportColumn.GroupCodes, code);
    }
    return group.id;
  });
};

const BANK_COLUMNS = [
  EPartnerImportColumn.BankShortName,
  EPartnerImportColumn.BankAccountNo,
  EPartnerImportColumn.BankAccountHolder,
  EPartnerImportColumn.BankBranch,
] as const;

/** QT-28 c: the four bank columns make at most one account, checked as QT-27.1 checks one. */
const readBankAccount = (
  cells: TPartnerImportCells,
  catalogues: IImportCatalogues,
): IImportBankAccount | null => {
  if (BANK_COLUMNS.every((column) => textOf(cells, column) === null)) {
    return null;
  }
  const shortName = required(cells, EPartnerImportColumn.BankShortName, Number.MAX_SAFE_INTEGER);
  const accountText = required(cells, EPartnerImportColumn.BankAccountNo, Number.MAX_SAFE_INTEGER);
  const accountHolder = required(
    cells,
    EPartnerImportColumn.BankAccountHolder,
    PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  );
  const branch = limited(cells, EPartnerImportColumn.BankBranch, PARTNER_BANK_BRANCH_MAX_LENGTH);
  const bankId = catalogues.banks.get(shortName.toLowerCase());
  if (bankId === undefined) {
    throw fault(EPartnerImportRowReason.BankNotFound, EPartnerImportColumn.BankShortName);
  }
  const accountNo = normalizeBankAccountNo(accountText);
  if (!PARTNER_BANK_ACCOUNT_NO_PATTERN.test(accountNo)) {
    throw fault(EPartnerImportRowReason.InvalidBankAccountNo, EPartnerImportColumn.BankAccountNo);
  }
  return { bankId, accountNo, accountHolder, branch };
};

/**
 * UC 4.6 step 4a: the checks of the partner form (UC 4.2 steps 5a to 5d) and of the bank and
 * group columns, in the order of the template's columns. The first fault is the row's reason.
 */
export const checkImportRow = (
  cells: TPartnerImportCells,
  catalogues: IImportCatalogues,
): TImportRowCheck => {
  try {
    const code = readCode(cells);
    const name = required(cells, EPartnerImportColumn.Name, PARTNER_NAME_MAX_LENGTH);
    const shortName = limited(cells, EPartnerImportColumn.ShortName, PARTNER_SHORT_NAME_MAX_LENGTH);
    const kind = readKind(cells);
    const isForeign = flag(cells, EPartnerImportColumn.IsForeign);
    const taxCode = readTaxCode(cells, kind, isForeign);
    const isCustomer = flag(cells, EPartnerImportColumn.IsCustomer);
    const isSupplier = flag(cells, EPartnerImportColumn.IsSupplier);
    if (!isCustomer && !isSupplier) {
      throw fault(EPartnerImportRowReason.RoleRequired);
    }
    const entry: IImportEntry = {
      code,
      name,
      shortName,
      kind,
      isForeign,
      taxCode,
      isCustomer,
      isSupplier,
      address: limited(cells, EPartnerImportColumn.Address, PARTNER_ADDRESS_MAX_LENGTH),
      email: readEmail(cells),
      phone: limited(cells, EPartnerImportColumn.Phone, PARTNER_PHONE_MAX_LENGTH),
      contactName: limited(
        cells,
        EPartnerImportColumn.ContactName,
        PARTNER_CONTACT_NAME_MAX_LENGTH,
      ),
      receivableCreditDays: creditDays(cells, EPartnerImportColumn.ReceivableCreditDays),
      payableCreditDays: creditDays(cells, EPartnerImportColumn.PayableCreditDays),
      identityNo: readIdentityNo(cells, kind),
      groupIds: readGroups(cells, catalogues),
      note: limited(cells, EPartnerImportColumn.Note, PARTNER_NOTE_MAX_LENGTH),
      bankAccount: readBankAccount(cells, catalogues),
    };
    return { entry };
  } catch (error) {
    if (error instanceof RowFault) {
      return { reason: error.reason };
    }
    throw error;
  }
};
