import {
  BANK_ACCOUNT_NO_PATTERN,
  EApiErrorCode,
  ECompanyRole,
  EPayrollRequestKind,
  IApiFieldError,
  normalizePersonalNumber,
  TPayrollApproverRole,
} from '@finny/shared';
import { fieldError } from '../../../common/exceptions/fields-rejected';

const isBlank = (value: string | null | undefined): boolean => !value?.trim();

/** A company of the group, as the fallback order reads it. */
export interface IGroupCompany {
  id: string;
  code: string;
  isRoot: boolean;
}

/** What `chooseApprover` reads when a request is sent. */
export interface IApproverFacts {
  recordCompanyId: string;
  senderId: string;
  /** The users for whom the record is their own (QT-44.4): the linked one and same citizen id. */
  ownerIds: readonly string[];
  /** Active companies of the group. */
  companies: readonly IGroupCompany[];
  /** Active users holding each approving role, by company id. */
  holders: Record<TPayrollApproverRole, Partial<Record<string, readonly string[]>>>;
}

export interface IApproverChoice {
  role: TPayrollApproverRole;
  companyId: string;
  /** Đ2d: nobody holding the usual role could approve. */
  isFallback: boolean;
}

/** QT-44.5 b c: an active holder of the role who neither sent the request nor owns the record. */
export const isValidApprover = (
  callerId: string,
  activeHolders: readonly string[],
  { senderId, ownerIds }: { senderId: string; ownerIds: readonly string[] },
): boolean =>
  activeHolders.includes(callerId) && callerId !== senderId && !ownerIds.includes(callerId);

/**
 * Bảng 3.2, QT-44.4, QT-44.5: the role that decides, fixed when the request is sent. The chief
 * accountant of the record's company; its director when the record is a chief accountant's own;
 * when nobody of that role may decide, the director of the company, of the root company, then of
 * another company by code. A request is never blocked for want of an approver (QT-44.5 f): with
 * nobody at all, the director of the company is named all the same.
 */
export const chooseApprover = (facts: IApproverFacts): IApproverChoice => {
  const { recordCompanyId, holders, companies } = facts;
  const anyValid = (role: TPayrollApproverRole, companyId: string): boolean =>
    (holders[role][companyId] ?? []).some((userId) => isValidApprover(userId, [userId], facts));
  const isChiefAccountantsOwn = facts.ownerIds.some((userId) =>
    (holders[ECompanyRole.ChiefAccountant][recordCompanyId] ?? []).includes(userId),
  );
  const usual: TPayrollApproverRole = isChiefAccountantsOwn
    ? ECompanyRole.Ceo
    : ECompanyRole.ChiefAccountant;
  if (anyValid(usual, recordCompanyId)) {
    return { role: usual, companyId: recordCompanyId, isFallback: false };
  }
  const root = companies.find((company) => company.isRoot);
  const others = companies
    .filter((company) => company.id !== recordCompanyId && !company.isRoot)
    .sort((left, right) => left.code.localeCompare(right.code));
  const order = [
    recordCompanyId,
    ...(root && root.id !== recordCompanyId ? [root.id] : []),
    ...others.map((company) => company.id),
  ];
  const companyId = order.find((id) => anyValid(ECompanyRole.Ceo, id)) ?? recordCompanyId;
  return { role: ECompanyRole.Ceo, companyId, isFallback: true };
};

/** The body of a request, as `checkPayrollRequestFields` reads it. */
export interface IPayrollRequestFields {
  kind: EPayrollRequestKind;
  bankId: string | null;
  accountNo: string | null;
  holder: string | null;
  reason: string;
  documentId: string | null;
}

/** The account in use, the number in clear. */
export interface ICurrentPayrollAccount {
  bankId: string;
  accountNo: string;
  holder: string;
}

/**
 * Đ2a, Đ2b, Đ2c, Đ2h: every broken field at once. A removal only needs a reason and the document
 * (QT-44.2 h); the request a new record starts with has no reason (step 4). The same three pieces as the account in use are refused; a new holder name alone is
 * a change (QT-44.2 d).
 */
export const checkPayrollRequestFields = (
  input: IPayrollRequestFields,
  current: ICurrentPayrollAccount | null,
  { isReasonRequired = true }: { isReasonRequired?: boolean } = {},
): IApiFieldError[] => {
  const errors: IApiFieldError[] = [];
  const isRemoval = input.kind === EPayrollRequestKind.Remove;
  const accountNo = normalizePersonalNumber(input.accountNo ?? '');
  if (!isRemoval) {
    if (isBlank(input.bankId)) {
      errors.push(fieldError('bankId', EApiErrorCode.FieldRequired));
    }
    if (isBlank(input.accountNo)) {
      errors.push(fieldError('accountNo', EApiErrorCode.FieldRequired));
    } else if (!BANK_ACCOUNT_NO_PATTERN.test(accountNo)) {
      errors.push(fieldError('accountNo', EApiErrorCode.BankAccountNoInvalid));
    }
    if (isBlank(input.holder)) {
      errors.push(fieldError('holder', EApiErrorCode.FieldRequired));
    }
  }
  if (isReasonRequired && isBlank(input.reason)) {
    errors.push(fieldError('reason', EApiErrorCode.FieldRequired));
  }
  if (isBlank(input.documentId)) {
    errors.push(fieldError('documentId', EApiErrorCode.BankDocumentRequired));
  }
  const isSame =
    !isRemoval &&
    current !== null &&
    errors.length === 0 &&
    input.bankId === current.bankId &&
    accountNo === current.accountNo &&
    input.holder?.trim() === current.holder;
  return isSame ? [fieldError('accountNo', EApiErrorCode.PayrollAccountUnchanged)] : errors;
};

/**
 * QT-44.2 g: the sender, the approver, and whoever holds HR or the chief accountant role at the
 * record's company open the bank document.
 */
export const canOpenDocument = ({
  isSender,
  isApprover,
  isHrOrChiefAccountant,
}: {
  isSender: boolean;
  isApprover: boolean;
  isHrOrChiefAccountant: boolean;
}): boolean => isSender || isApprover || isHrOrChiefAccountant;
