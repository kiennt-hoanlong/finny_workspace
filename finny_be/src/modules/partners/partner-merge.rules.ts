import {
  EApiErrorCode,
  EPartnerIdentityField,
  EPartnerKind,
  EPartnerStatus,
  normalizePartnerCode,
  normalizePartnerNameKey,
} from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { composeBankAccountKey } from './partner-bank-account.rules';
import { partnerMergedError } from './partner-errors';
import { identityNosOf } from './partner-match.rules';

export interface IMergeMembership {
  groupId: string;
  group: { isActive: boolean };
}

export interface IMergeBankAccount {
  bankId: string;
  /** The bank typed in at "Ngân hàng nước ngoài" (QT-27.1 d): moved with the account. */
  foreignBankName: string | null;
  foreignSwiftCode: string | null;
  accountNo: string;
  branch: string | null;
  accountHolder: string | null;
  /** Taken as it is: an account the partner merged stopped using stays stopped. */
  isActive: boolean;
}

/** The fields the partner kept takes from the partner merged when it has none (QT-13.3 e). */
const FILLED_FIELDS = [
  'shortName',
  'taxCode',
  'address',
  'email',
  'phone',
  'contactName',
  'receivableCreditDays',
  'payableCreditDays',
  'note',
] as const;

type TFilledField = (typeof FILLED_FIELDS)[number];

/** What a merge reads of each partner of the pair, inside its transaction. */
export interface IMergeCandidate {
  id: string;
  code: string;
  name: string;
  status: EPartnerStatus;
  kind: EPartnerKind;
  createdAt: Date;
  internalCompanyId: string | null;
  isCustomer: boolean;
  isSupplier: boolean;
  shortName: string | null;
  taxCode: string | null;
  /** Individuals only. */
  identityNo: string | null;
  /** QT-13.3 f: the ID numbers of partners merged into it before. */
  otherIdentityNos: string[];
  address: string | null;
  email: string | null;
  phone: string | null;
  contactName: string | null;
  receivableCreditDays: number | null;
  payableCreditDays: number | null;
  note: string | null;
  aliases: { name: string }[];
  groups: IMergeMembership[];
  bankAccounts: IMergeBankAccount[];
  /** UC 4.7: what each company set for it. */
  companySettings: IMergeCompanySetting[];
}

/** What one company set for a partner of the pair (UC 4.7), as it is copied. */
export interface IMergeCompanySetting {
  companyId: string;
  receivableAccountCode: string | null;
  payableAccountCode: string | null;
  creditLimit: Prisma.Decimal | null;
  receivableCreditDays: number | null;
  payableCreditDays: number | null;
}

/** What the partner kept takes from the partner merged: only what it lacks, each once. */
export interface IMergePlan {
  /** The empty fields it fills, and the roles of both (QT-13.3 d, e). */
  fill: Partial<
    Pick<
      IMergeCandidate,
      TFilledField | 'identityNo' | 'otherIdentityNos' | 'isCustomer' | 'isSupplier'
    >
  >;
  groupIds: string[];
  /** Never the default account, even for a partner kept that has none (QT-07 b, QT-13.3 b). */
  bankAccounts: IMergeBankAccount[];
  /** The names of the partner merged it does not carry yet, as aliases (QT-14 d). */
  aliases: { name: string; nameKey: string }[];
  /** The settings of the companies that set none for it yet (QT-13.3 a, b). */
  companySettings: IMergeCompanySetting[];
}

/** What the accountant sends to confirm. */
export interface IMergeConfirmation {
  typedCode: string;
  verificationNote: string | null;
}

const differs = (first: string | null, second: string | null): boolean =>
  first !== null && second !== null && first !== second;

/** QT-13.2 a: the fields both partners have, with different values. */
export const findIdentityMismatches = (
  first: Pick<IMergeCandidate, 'taxCode' | 'identityNo'>,
  second: Pick<IMergeCandidate, 'taxCode' | 'identityNo'>,
): EPartnerIdentityField[] => [
  ...(differs(first.taxCode, second.taxCode) ? [EPartnerIdentityField.TaxCode] : []),
  ...(differs(first.identityNo, second.identityNo) ? [EPartnerIdentityField.IdentityNo] : []),
];

/** QT-13.1 b: two partners marked as different companies, or one marked and one not. */
export const isBlockedByInternalCompany = (
  first: Pick<IMergeCandidate, 'internalCompanyId'>,
  second: Pick<IMergeCandidate, 'internalCompanyId'>,
): boolean => first.internalCompanyId !== second.internalCompanyId;

/**
 * The partner to keep, chosen beforehand: the one created first, which is usually the one brought
 * over from MISA (UC 4.9 step 2). The code breaks a tie.
 */
export const pickSuggestedKeep = <T extends Pick<IMergeCandidate, 'code' | 'createdAt'>>(
  first: T,
  second: T,
): T => {
  const order = first.createdAt.getTime() - second.createdAt.getTime();
  return order < 0 || (order === 0 && first.code <= second.code) ? first : second;
};

/**
 * The names of `merged`, its own then its aliases, that `kept` does not carry yet as its name or
 * an alias, case and spaces ignored (QT-14 d). Each comes once.
 */
export const findAliasesAdded = (
  kept: Pick<IMergeCandidate, 'name' | 'aliases'>,
  merged: Pick<IMergeCandidate, 'name' | 'aliases'>,
): { name: string; nameKey: string }[] => {
  const carried = new Set(
    [kept.name, ...kept.aliases.map(({ name }) => name)].map(normalizePartnerNameKey),
  );
  const added: { name: string; nameKey: string }[] = [];
  for (const name of [merged.name, ...merged.aliases.map((alias) => alias.name)]) {
    const nameKey = normalizePartnerNameKey(name);
    if (!carried.has(nameKey)) {
      carried.add(nameKey);
      added.push({ name, nameKey });
    }
  }
  return added;
};

/**
 * Why `merged` cannot be merged into `kept` now, or `null` when it can. Checked in the order the
 * screen shows them: a merged partner, the internal company (2c), the verification note (3b),
 * then the code typed (3c).
 */
export const findMergeRefusal = (
  kept: IMergeCandidate,
  merged: IMergeCandidate,
  { typedCode, verificationNote }: IMergeConfirmation,
): AppException | null => {
  if (kept.status === EPartnerStatus.Merged || merged.status === EPartnerStatus.Merged) {
    return partnerMergedError();
  }
  if (isBlockedByInternalCompany(kept, merged)) {
    return new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.PartnerMergeBlocked,
      'The two partners differ in their internal company',
    );
  }
  if (findIdentityMismatches(kept, merged).length > 0 && verificationNote === null) {
    return new AppException(
      HttpStatus.BAD_REQUEST,
      EApiErrorCode.PartnerMergeVerificationRequired,
      'The two partners have different tax codes or ID numbers: a verification note is needed',
    );
  }
  // QT-01: codes are compared whatever their case, the spaces around them left out.
  if (normalizePartnerCode(typedCode) !== normalizePartnerCode(merged.code)) {
    return new AppException(
      HttpStatus.BAD_REQUEST,
      EApiErrorCode.PartnerMergeCodeMismatch,
      'The code typed is not the code of the partner merged',
    );
  }
  return null;
};

const fillEmptyFields = (kept: IMergeCandidate, merged: IMergeCandidate): IMergePlan['fill'] => {
  const fill: IMergePlan['fill'] = {};
  for (const field of FILLED_FIELDS) {
    if (kept[field] === null && merged[field] !== null) {
      Object.assign(fill, { [field]: merged[field] });
    }
  }
  // Table 4.2 field 16: only an individual keeps an ID number.
  if (kept.kind === EPartnerKind.Individual) {
    if (kept.identityNo === null && merged.identityNo) {
      fill.identityNo = merged.identityNo;
    }
    // QT-13.3 f: a number of the partner merged that differs is kept as another one.
    const held = new Set(identityNosOf({ ...kept, ...fill }));
    const added = [...new Set(identityNosOf(merged))].filter((number) => !held.has(number));
    if (added.length > 0) {
      fill.otherIdentityNos = [...kept.otherIdentityNos, ...added];
    }
  }
  if (!kept.isCustomer && merged.isCustomer) {
    fill.isCustomer = true;
  }
  if (!kept.isSupplier && merged.isSupplier) {
    fill.isSupplier = true;
  }
  return fill;
};

/**
 * What the partner kept takes from the partner merged (QT-13.3). An inactive group takes no new
 * partner, so its memberships are not taken: the partner merged keeps them, as it keeps
 * everything it had.
 */
export const planMerge = (kept: IMergeCandidate, merged: IMergeCandidate): IMergePlan => {
  const groupIds = new Set(kept.groups.map(({ groupId }) => groupId));
  const accounts = new Set(kept.bankAccounts.map(composeBankAccountKey));
  const settingCompanyIds = new Set(kept.companySettings.map(({ companyId }) => companyId));
  return {
    fill: fillEmptyFields(kept, merged),
    groupIds: merged.groups
      .filter(({ groupId, group }) => group.isActive && !groupIds.has(groupId))
      .map(({ groupId }) => groupId),
    bankAccounts: merged.bankAccounts.filter(
      (account) => !accounts.has(composeBankAccountKey(account)),
    ),
    aliases: findAliasesAdded(kept, merged),
    companySettings: merged.companySettings.filter(
      ({ companyId }) => !settingCompanyIds.has(companyId),
    ),
  };
};
