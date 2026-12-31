import {
  BANK_ACCOUNT_NO_PATTERN,
  EApiErrorCode,
  EPayrollConfirmerRole,
  EPayrollRequestKind,
  IApiFieldError,
  normalizePayrollAccountNo,
} from '@finny/shared';
import { fieldError } from '../../../common/exceptions/fields-rejected';

const DAY_MS = 24 * 60 * 60 * 1000;
/** How far back QT-44.7b e f and QT-44.8 look for the accounts of a record and their addresses. */
const OWNER_HISTORY_DAYS = 90;

/** The first moment of the 90 days that end at `at`. */
export const findOwnerHistoryStart = (at: Date): Date =>
  new Date(at.getTime() - OWNER_HISTORY_DAYS * DAY_MS);

/**
 * QT-44.7b f: when the account linked to a record was last changed or removed, for the note of the
 * confirmation dialog; `null` when that is more than 90 days ago or never happened.
 */
export const findRecentLinkChange = (unlinkedAt: Date | null, now: Date): Date | null =>
  unlinkedAt !== null && unlinkedAt >= findOwnerHistoryStart(now) ? unlinkedAt : null;

const isBlank = (value: string | null | undefined): boolean => !value?.trim();

/** An active company of the group, as the order of QT-44.5 d reads it. */
export interface IGroupCompany {
  id: string;
  code: string;
  /** `null` for the root company (Hoàn Long). */
  parentId: string | null;
}

/** What decides who confirms a request, read when it is sent and again at every decision. */
export interface IConfirmerFacts {
  recordCompanyId: string;
  senderId: string;
  /** The users for whom the record is their own (QT-44.4): the linked one and same citizen id. */
  ownerIds: readonly string[];
  /** Active companies of the group. */
  companies: readonly IGroupCompany[];
  /**
   * The parent of each company, active or not: only read to find the parent of the record's
   * company while that one is inactive.
   */
  parentIds: Partial<Record<string, string | null>>;
  /**
   * The valid HR head of each company, by company id: the head of its marked department in use,
   * with a working record there and an active account (QT-17 d, h; QT-44.5 a, c).
   */
  hrHeads: Partial<Record<string, string>>;
  /** Active users holding the director role, by company id. */
  ceos: Partial<Record<string, readonly string[]>>;
}

/** The confirming role and where it is held, as a request keeps it (QT-44.5 e). */
export interface IFixedConfirmer {
  /** `null`: sent under the rule before TASK-1353, for a chief accountant. */
  role: EPayrollConfirmerRole | null;
  companyId: string;
}

export interface IConfirmerChoice {
  role: EPayrollConfirmerRole;
  companyId: string;
  /** Who may decide now. Empty: nobody for the moment, and the request waits (QT-44.5 h). */
  userIds: string[];
}

/** QT-44.5 b: nobody confirms a request they sent, nor one for their own record. */
const mayConfirm = (userId: string, { senderId, ownerIds }: IConfirmerFacts): boolean =>
  userId !== senderId && !ownerIds.includes(userId);

const directorsOf = (companyId: string, facts: IConfirmerFacts): string[] =>
  (facts.ceos[companyId] ?? []).filter((userId) => mayConfirm(userId, facts));

/** QT-44.5 d: the company of the record, the root company, then the others by code. */
const orderDirectorCompanies = ({ recordCompanyId, companies }: IConfirmerFacts): string[] => {
  const root = companies.find((company) => company.parentId === null);
  const others = companies
    .filter((company) => company.id !== recordCompanyId && company.id !== root?.id)
    .sort((left, right) => left.code.localeCompare(right.code));
  return [
    recordCompanyId,
    ...(root && root.id !== recordCompanyId ? [root.id] : []),
    ...others.map((company) => company.id),
  ];
};

/**
 * The parent of the record's company, whose HR head comes first of the substitutes (QT-44.5 d). A
 * record at an inactive company keeps the substitute it would have were the company active, so its
 * request already waits with who decides it later; its parent counts only while active (QT-16.2).
 */
const findParentId = ({
  recordCompanyId,
  companies,
  parentIds,
}: IConfirmerFacts): string | null => {
  const recordCompany = companies.find((company) => company.id === recordCompanyId);
  if (recordCompany) {
    return recordCompany.parentId;
  }
  const parentId = parentIds[recordCompanyId] ?? null;
  return companies.some((company) => company.id === parentId) ? parentId : null;
};

/**
 * Bảng 3.2, QT-44.5 a to f, h: who confirms, by the facts of this moment. The HR head of the
 * record's company; its director when the record is that HR head's own. When nobody valid holds
 * that role (QT-44.5 d): the HR head of the parent company unless the record is theirs, then the
 * director of the company, of the root company, of another company by code. When the order runs
 * out (QT-44.5 h) the usual role is named with nobody to hold it: the request waits.
 */
export const chooseConfirmer = (facts: IConfirmerFacts): IConfirmerChoice => {
  const { recordCompanyId, hrHeads } = facts;
  const ownHead = hrHeads[recordCompanyId];
  if (ownHead !== undefined && mayConfirm(ownHead, facts)) {
    return { role: EPayrollConfirmerRole.HrHead, companyId: recordCompanyId, userIds: [ownHead] };
  }
  const { Ceo, HrHead } = EPayrollConfirmerRole;
  if (ownHead !== undefined && directorsOf(recordCompanyId, facts).length > 0) {
    return { role: Ceo, companyId: recordCompanyId, userIds: directorsOf(recordCompanyId, facts) };
  }
  const parentId = findParentId(facts);
  const parentHead = parentId === null ? undefined : hrHeads[parentId];
  if (parentId !== null && parentHead !== undefined && mayConfirm(parentHead, facts)) {
    return { role: HrHead, companyId: parentId, userIds: [parentHead] };
  }
  const companyId = orderDirectorCompanies(facts).find((id) => directorsOf(id, facts).length > 0);
  if (companyId !== undefined) {
    return { role: Ceo, companyId, userIds: directorsOf(companyId, facts) };
  }
  return { role: ownHead === undefined ? HrHead : Ceo, companyId: recordCompanyId, userIds: [] };
};

/**
 * Whether the choice is the usual one of Bảng 3.2: the HR head of the record's company, or its
 * director for that HR head's own record. Anything else is a substitute of QT-44.5 d, which the
 * monthly report names.
 */
export const isUsualConfirmer = (
  { role, companyId }: Pick<IConfirmerChoice, 'role' | 'companyId'>,
  { recordCompanyId, hrHeads }: Pick<IConfirmerFacts, 'recordCompanyId' | 'hrHeads'>,
): boolean =>
  companyId === recordCompanyId &&
  (role === EPayrollConfirmerRole.HrHead || hrHeads[recordCompanyId] !== undefined);

/**
 * D1a, QT-44.5 e, QT-44.9 a to c: who may decide a waiting request now. Whoever validly holds the
 * role fixed when it was sent, a new head included; while nobody does, or for a request of the rule
 * before TASK-1353, the substitute `chooseConfirmer` names from the facts of this moment.
 */
export const resolveConfirmers = (
  { role, companyId }: IFixedConfirmer,
  facts: IConfirmerFacts,
): IConfirmerChoice => {
  if (role !== null) {
    const head = facts.hrHeads[companyId];
    const holders =
      role === EPayrollConfirmerRole.HrHead
        ? [...(head !== undefined && mayConfirm(head, facts) ? [head] : [])]
        : directorsOf(companyId, facts);
    if (holders.length > 0) {
      return { role, companyId, userIds: holders };
    }
  }
  return chooseConfirmer(facts);
};

/** The body of a request, as `checkPayrollRequestFields` reads it. */
export interface IPayrollRequestFields {
  kind: EPayrollRequestKind;
  bankId: string | null;
  accountNo: string | null;
  holder: string | null;
  reason: string;
}

/** The account in use, the number in clear. */
export interface ICurrentPayrollAccount {
  bankId: string;
  accountNo: string;
  holder: string;
}

/**
 * Đ2a, Đ2b, Đ2c: every broken field at once. A removal only needs a reason (QT-44.2 h). A missing
 * bank document breaks nothing: it marks the request (`isMissingFile`). The same three pieces as
 * the account in use are refused; a new holder name alone is a change (QT-44.2 d).
 */
export const checkPayrollRequestFields = (
  input: IPayrollRequestFields,
  current: ICurrentPayrollAccount | null,
): IApiFieldError[] => {
  const errors: IApiFieldError[] = [];
  const isRemoval = input.kind === EPayrollRequestKind.Remove;
  const accountNo = normalizePayrollAccountNo(input.accountNo ?? '');
  if (!isRemoval) {
    if (isBlank(input.bankId)) {
      errors.push(fieldError('bankId', EApiErrorCode.FieldRequired));
    }
    // Đ2a: a number with nothing left once spaces and dashes go is missing, not badly formed.
    if (isBlank(accountNo)) {
      errors.push(fieldError('accountNo', EApiErrorCode.FieldRequired));
    } else if (!BANK_ACCOUNT_NO_PATTERN.test(accountNo)) {
      errors.push(fieldError('accountNo', EApiErrorCode.BankAccountNoInvalid));
    }
    if (isBlank(input.holder)) {
      errors.push(fieldError('holder', EApiErrorCode.FieldRequired));
    }
  }
  if (isBlank(input.reason)) {
    errors.push(fieldError('reason', EApiErrorCode.FieldRequired));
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
 * QT-44.2 g: three people open the bank document: the sender, the confirmer, and whoever holds
 * the HR role at the record's company.
 */
export const canOpenDocument = ({
  isSender,
  isConfirmer,
  isHr,
}: {
  isSender: boolean;
  /** May decide the request now, or decided it. */
  isConfirmer: boolean;
  isHr: boolean;
}): boolean => isSender || isConfirmer || isHr;

/**
 * QT-44.2 f: "Thiếu tệp", for a request sent without its bank document. One whose document was
 * erased with the personal data of the record (QT-21b d) had it, and is not marked.
 */
export const isMissingFile = ({
  documentId,
  employee,
}: {
  documentId: string | null;
  employee: { personalDataErasedAt: Date | null };
}): boolean => documentId === null && employee.personalDataErasedAt === null;
