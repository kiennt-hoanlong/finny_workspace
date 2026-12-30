import {
  EPartnerImportAccountFault,
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerKind,
  IPartnerImportAccountNote,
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

/** What the four bank columns of a row give (QT-28 c, d). */
export interface IImportRowAccount {
  /** The account to add. `null` without one, and when it is wrong: `note` then says why. */
  account: IImportBankAccount | null;
  note: IPartnerImportAccountNote | null;
  /**
   * The number typed, once it has the form of an account number: the partner paid there is looked
   * for whether the account is added or not (QT-21 b).
   */
  accountNo: string | null;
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
  bankAccount: IImportRowAccount;
}

export type TImportRowCheck =
  | { entry: IImportEntry; reason?: never }
  | { entry?: never; reason: IPartnerImportRowReasonDetail };

/** A cell's text, trimmed; `null` when it is empty. */
const textOf = (cells: TPartnerImportCells, column: EPartnerImportColumn): string | null => {
  const text = cells[column]?.trim() ?? '';
  return text === '' ? null : text;
};

/** Thrown inside `checkImportRow` to stop at the first fault, in the order it gives. */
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

const required = (cells: TPartnerImportCells, column: EPartnerImportColumn): string => {
  const text = textOf(cells, column);
  if (text === null) {
    throw fault(EPartnerImportRowReason.Required, column);
  }
  return text;
};

const checkLength = (text: string, column: EPartnerImportColumn, maxLength: number): void => {
  if (text.length > maxLength) {
    throw fault(EPartnerImportRowReason.TooLong, column);
  }
};

const limited = (
  cells: TPartnerImportCells,
  column: EPartnerImportColumn,
  maxLength: number,
): string | null => {
  const text = textOf(cells, column);
  if (text !== null) {
    checkLength(text, column, maxLength);
  }
  return text;
};

/** Reads a yes/no cell; `null` is text that is neither. */
export type TReadFlag = typeof parsePartnerImportFlag;

const flag = (
  cells: TPartnerImportCells,
  column: EPartnerImportColumn,
  readFlag: TReadFlag,
): boolean => {
  const value = readFlag(cells[column]);
  if (value === null) {
    throw fault(EPartnerImportRowReason.InvalidValue, column);
  }
  return value;
};

/**
 * UC 4.2 5b (QT-03): neither role is given. A cell with another word than yes or no is not one
 * left empty: what it holds is told among the values of 5d.
 */
const checkRole = (cells: TPartnerImportCells, readFlag: TReadFlag): void => {
  const roles = [EPartnerImportColumn.IsCustomer, EPartnerImportColumn.IsSupplier];
  if (roles.every((column) => readFlag(cells[column]) === false)) {
    throw fault(EPartnerImportRowReason.RoleRequired);
  }
};

/** Whole days, as the form takes them: "030" is 30, "12.5" and "-5" are refused. */
const creditDays = (cells: TPartnerImportCells, column: EPartnerImportColumn): number | null => {
  const text = textOf(cells, column);
  if (text === null) {
    return null;
  }
  const days = /^\d+$/.test(text) ? Number(text) : Number.NaN;
  if (!(days <= PARTNER_CREDIT_DAYS_MAX)) {
    throw fault(EPartnerImportRowReason.InvalidValue, column);
  }
  return days;
};

/** The code in its stored form, once it is no longer than one may be (UC 4.2 5c). */
const readCode = (cells: TPartnerImportCells): string | null => {
  const text = textOf(cells, EPartnerImportColumn.Code);
  if (text === null) {
    return null;
  }
  const code = normalizePartnerCode(text);
  if (code.length > PARTNER_CODE_MAX_LENGTH) {
    throw fault(EPartnerImportRowReason.CodeTooLong, EPartnerImportColumn.Code);
  }
  return code;
};

/** QT-02 a, one of the values of 5d. */
const checkCodeCharacters = (code: string | null): void => {
  if (code !== null && !PARTNER_CODE_PATTERN.test(code)) {
    throw fault(EPartnerImportRowReason.InvalidValue, EPartnerImportColumn.Code);
  }
};

const readKind = (text: string): EPartnerKind => {
  const kind = parsePartnerImportKind(text);
  if (kind === null) {
    throw fault(EPartnerImportRowReason.InvalidValue, EPartnerImportColumn.Kind);
  }
  return kind;
};

/**
 * QT-04 c, as the partner form checks it (UC 4.2 5d). A row may leave it empty: MISA asks no tax
 * code of a bank or a public office, and accounting adds it later (QT-04 a).
 */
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
  if (partnerTaxCodeProblem({ kind, isForeign, taxCode, mayBeMissing: true }) !== null) {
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

/**
 * QT-28 c, d: the four bank columns make at most one account, checked as QT-27.1 checks one. A wrong
 * account never keeps the partner out: it is left out, and the note says the first thing wrong with
 * it, a cell left empty counting only once the cells filled in are right.
 */
const readBankAccount = (
  cells: TPartnerImportCells,
  catalogues: IImportCatalogues,
): IImportRowAccount => {
  const { BankShortName, BankAccountNo, BankAccountHolder, BankBranch } = EPartnerImportColumn;
  const bankName = textOf(cells, BankShortName);
  const numberText = textOf(cells, BankAccountNo);
  const accountHolder = textOf(cells, BankAccountHolder);
  const branch = textOf(cells, BankBranch);
  const bankId = bankName === null ? undefined : catalogues.banks.get(bankName.toLowerCase());
  const typedNo = normalizeBankAccountNo(numberText ?? '');
  const accountNo = PARTNER_BANK_ACCOUNT_NO_PATTERN.test(typedNo) ? typedNo : null;
  const leaveOut = (
    fault: EPartnerImportAccountFault,
    column: EPartnerImportColumn,
  ): IImportRowAccount => ({ account: null, note: { fault, column }, accountNo });

  if (bankName !== null && bankId === undefined) {
    return leaveOut(EPartnerImportAccountFault.BankNotFound, BankShortName);
  }
  if (numberText !== null && accountNo === null) {
    return leaveOut(EPartnerImportAccountFault.InvalidAccountNo, BankAccountNo);
  }
  if ([bankName, numberText, accountHolder, branch].every((text) => text === null)) {
    return { account: null, note: null, accountNo };
  }
  if (bankId === undefined) {
    return leaveOut(EPartnerImportAccountFault.Missing, BankShortName);
  }
  if (accountNo === null) {
    return leaveOut(EPartnerImportAccountFault.Missing, BankAccountNo);
  }
  if (accountHolder === null) {
    return leaveOut(EPartnerImportAccountFault.Missing, BankAccountHolder);
  }
  if (accountHolder.length > PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH) {
    return leaveOut(EPartnerImportAccountFault.TooLong, BankAccountHolder);
  }
  if (branch !== null && branch.length > PARTNER_BANK_BRANCH_MAX_LENGTH) {
    return leaveOut(EPartnerImportAccountFault.TooLong, BankBranch);
  }
  return { account: { bankId, accountNo, accountHolder, branch }, note: null, accountNo };
};

/**
 * UC 4.6 step 4a: the checks of the partner form and of the group column. The first fault is the
 * row's reason, in the order the form gives them (UC 4.2 step 5): what is missing (5a), the role
 * (5b), a code too long (5c), then the values their columns cannot take (5d), each group in the
 * order of table 4.2. The bank columns make no fault (QT-28 d).
 *
 * A row that already waits for a choice is read with `parseWaitingPartnerImportFlag`.
 */
export const checkImportRow = (
  cells: TPartnerImportCells,
  catalogues: IImportCatalogues,
  readFlag: TReadFlag = parsePartnerImportFlag,
): TImportRowCheck => {
  try {
    const name = required(cells, EPartnerImportColumn.Name);
    const kindText = required(cells, EPartnerImportColumn.Kind);
    checkRole(cells, readFlag);
    const code = readCode(cells);

    checkCodeCharacters(code);
    checkLength(name, EPartnerImportColumn.Name, PARTNER_NAME_MAX_LENGTH);
    const shortName = limited(cells, EPartnerImportColumn.ShortName, PARTNER_SHORT_NAME_MAX_LENGTH);
    const kind = readKind(kindText);
    const isForeign = flag(cells, EPartnerImportColumn.IsForeign, readFlag);
    const taxCode = readTaxCode(cells, kind, isForeign);
    const isCustomer = flag(cells, EPartnerImportColumn.IsCustomer, readFlag);
    const isSupplier = flag(cells, EPartnerImportColumn.IsSupplier, readFlag);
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
