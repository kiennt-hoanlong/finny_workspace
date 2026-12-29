import {
  EApiErrorCode,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStepStatus,
} from '@finny/shared';

import { formatVnDateTime, getErrorTextKey, hasErrorCode, isApiError } from '@/lib';

import { formatCompanyNames } from './format';
import { getPartnerErrorText } from './partner-error-text';

import type {
  ECompanyRole,
  IPartnerCodeChange,
  IPartnerCodeChangePreview,
  IPartnerCodeChangeStep,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';
import type { TFunction } from 'i18next';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

type TPartnerCodeChangeStepHolder = Pick<IPartnerCodeChangeStep, 'role' | 'company'>;

/**
 * A role as the screens name it. FIN-01 QT-24 lets an administrator rename a role: until an API
 * carries those names, the fixed ones of the locale files stand in.
 */
export const formatCompanyRole = (role: ECompanyRole, t: TTranslate): string =>
  t(`companyRole.${role}`, { ns: 'common' });

/** Who decides a step, by role as design 4.10 writes it: "Tổng giám đốc Hoàn Long". */
export const formatCodeChangeStepActor = (
  { role, company }: TPartnerCodeChangeStepHolder,
  t: TTranslate,
): string =>
  t('codeChange.steps.actor', { role: formatCompanyRole(role, t), company: company.name });

/**
 * "Kế toán trưởng, 15/01/2027 09:00": the sender by the roles held when sending, then when, in
 * Vietnam time. A sender who held no role at the company is named instead.
 */
export const formatCodeChangeSubmitter = (
  { submitterRoles, submittedBy, submittedAt }: IPartnerCodeChange,
  t: TTranslate,
): string =>
  t('codeChange.request.submitterValue', {
    who: submitterRoles.map((role) => formatCompanyRole(role, t)).join(', ') || submittedBy.name,
    time: formatVnDateTime(new Date(submittedAt)),
  });

/** A step as the grid and the phone list of "Các bước duyệt" show it. */
export interface IPartnerCodeChangeStepRow {
  role: TPartnerCodeChangeStepRole;
  /** "Bước kế toán trưởng". */
  name: string;
  /** Empty for a step nobody decides: one that is skipped, or that the request closed before. */
  actor: string;
  status: EPartnerCodeChangeStepStatus;
  /** When the step was approved or rejected, in Vietnam time, else empty. */
  time: string;
  /** Why the step was skipped, or why it was rejected, else empty. */
  note: string;
}

const formatCodeChangeStepNote = (step: IPartnerCodeChangeStep, t: TTranslate): string => {
  if (step.skipReason) {
    return t(`codeChange.steps.skip.${step.skipReason}`, {
      role: formatCompanyRole(step.role, t),
    });
  }
  return step.rejectReason ?? '';
};

/** A step somebody decides, or decided. */
const hasCodeChangeStepActor = ({ status }: IPartnerCodeChangeStep): boolean =>
  status !== EPartnerCodeChangeStepStatus.Skipped &&
  status !== EPartnerCodeChangeStepStatus.Undecided;

export const toCodeChangeStepRow = (
  step: IPartnerCodeChangeStep,
  t: TTranslate,
): IPartnerCodeChangeStepRow => ({
  role: step.role,
  name: t(`codeChange.steps.name.${step.role}`),
  actor: hasCodeChangeStepActor(step) ? formatCodeChangeStepActor(step, t) : '',
  status: step.status,
  time: step.decidedAt ? formatVnDateTime(new Date(step.decidedAt)) : '',
  note: formatCodeChangeStepNote(step, t),
});

/** Second line of a step on a phone: who and when, "Tổng giám đốc Hoàn Long · 15/01/2027 14:00". */
export const formatCodeChangeStepSummary = ({ actor, time }: IPartnerCodeChangeStepRow): string =>
  [actor, time].filter(Boolean).join(' · ');

/** The sentences for a request one step of which is skipped as it is sent. */
const SINGLE_APPROVER_KEYS: Partial<Record<EPartnerCodeChangeSkipReason, string>> = {
  [EPartnerCodeChangeSkipReason.SubmitterHoldsRole]:
    'codeChange.dialog.approvers.SUBMITTER_HOLDS_ROLE',
  [EPartnerCodeChangeSkipReason.NoOtherHolder]: 'codeChange.dialog.approvers.NO_OTHER_HOLDER',
};

const formatBothApprovers = (
  first: TPartnerCodeChangeStepHolder,
  second: TPartnerCodeChangeStepHolder,
  t: TTranslate,
): string => {
  const roles = {
    first: formatCompanyRole(first.role, t),
    second: formatCompanyRole(second.role, t),
  };
  // The CEO step passes to another company when the request's has no active CEO (QT-24.2 b).
  if (first.company.id !== second.company.id) {
    return t('codeChange.dialog.approvers.bothApart', {
      ...roles,
      firstCompany: first.company.name,
      secondCompany: second.company.name,
    });
  }
  return t('codeChange.dialog.approvers.both', { ...roles, company: first.company.name });
};

/**
 * Who would approve a request the caller sends now, as the send dialog of design 4.10 says it:
 * "Bạn giữ vai trò Kế toán trưởng ở Hoàn Long nên chỉ cần Tổng giám đốc duyệt." `null` when no
 * sentence fits, e.g. no step would run.
 */
export const formatCodeChangeApprovers = (
  { company, steps }: IPartnerCodeChangePreview,
  t: TTranslate,
): string | null => {
  const [first, second] = steps.filter(({ skipReason }) => skipReason === null);
  if (!first) return null;
  if (second) return formatBothApprovers(first, second, t);

  const skipped = steps.find(({ skipReason }) => skipReason !== null);
  const key = skipped?.skipReason ? SINGLE_APPROVER_KEYS[skipped.skipReason] : undefined;
  if (!skipped || !key) return null;
  return t(key, {
    skipped: formatCompanyRole(skipped.role, t),
    company: company.name,
    approver: formatCompanyRole(first.role, t),
  });
};

/** MSG-CHUNG-08 (UC 4.10 4f, issue #119): nobody writes for a company while it is inactive. */
export const formatCompanyInactive = (company: string, t: TTranslate): string =>
  t('company.inactiveNotice', { ns: 'common', company });

/**
 * "Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200" (UC 4.10 8, QT-25 d); `undefined`
 * while the code has not changed, which leaves no company to remind of.
 */
export const formatCodeChangeMisaReminder = (
  {
    misaCompanies,
    oldCode,
    newCode,
  }: Pick<IPartnerCodeChange, 'misaCompanies' | 'oldCode' | 'newCode'>,
  t: TTranslate,
): string | undefined =>
  misaCompanies.length > 0
    ? t('codeChange.notice.misa', {
        companies: formatCompanyNames(misaCompanies),
        oldCode,
        newCode,
      })
    : undefined;

/** What the sentences of a failed "Gửi duyệt" name. */
interface ICodeChangeSendNames {
  /** The working company, which the request would belong to. */
  company: string;
  /** The code of the partner. */
  code: string;
}

/**
 * Why "Gửi duyệt" failed, when no box of the send dialog explains it (UC 4.10 3c, MSG-CHUNG-09).
 */
export const getCodeChangeSendErrorText = (
  error: unknown,
  { company, code }: ICodeChangeSendNames,
  t: TTranslate,
  tCommon: TFunction<'common'>,
): string => {
  if (hasErrorCode(error, EApiErrorCode.PartnerCodeChangePending)) {
    return t('codeChange.dialog.error.pending', { code });
  }
  if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) {
    return formatCompanyInactive(company, t);
  }
  return getPartnerErrorText(error, 'changeCode', t, tCommon);
};

/** Whether approving the step of `role` changes the code: it waits, and is the last one to. */
export const isLastCodeChangeStep = (
  steps: Pick<IPartnerCodeChangeStep, 'role' | 'status'>[],
  role: TPartnerCodeChangeStepRole,
): boolean =>
  steps.every((step) =>
    step.role === role
      ? step.status === EPartnerCodeChangeStepStatus.Waiting
      : step.status === EPartnerCodeChangeStepStatus.Approved ||
        step.status === EPartnerCodeChangeStepStatus.Skipped,
  );

/** What the sentences of a failed command name, and what decides which one fits. */
interface ICodeChangeCommandFacts {
  /** The company of the request. */
  company: string;
  /** The code the request asks for. */
  newCode: string;
  /** The approval that would have changed the code: the request, read since, still waits for it. */
  isLastApproval?: boolean;
}

/**
 * Why a withdrawal, an approval or a rejection failed. The last approval fails with
 * `PARTNER_CODE_TAKEN` when another partner took the new code while the request waited; the request
 * still waits, and only a rejection closes it (UC 4.10 6c).
 */
export const getCodeChangeCommandErrorText = (
  error: unknown,
  { company, newCode, isLastApproval = false }: ICodeChangeCommandFacts,
  t: TTranslate,
  tCommon: TFunction<'common'>,
): string => {
  if (hasErrorCode(error, EApiErrorCode.PartnerCodeChangeDecided)) {
    return tCommon('error.doneBySomeoneElse');
  }
  if (hasErrorCode(error, EApiErrorCode.PartnerCodeTaken)) {
    return t('codeChange.notice.codeTaken', { code: newCode });
  }
  if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) {
    return formatCompanyInactive(company, t);
  }
  // The code changes in one transaction, which the server undid whole (6c). Not said after a timeout,
  // or an answer that breaks the contract: the code may still change.
  if (isLastApproval && isApiError(error) && getErrorTextKey(error) === 'error.unexpected') {
    return t('codeChange.notice.rolledBack');
  }
  return getPartnerErrorText(error, 'changeCode', t, tCommon);
};
