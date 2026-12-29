import {
  EApiErrorCode,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStepStatus,
} from '@finny/shared';

import { formatVnDateTime, getErrorTextKey, hasErrorCode } from '@/lib';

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
 * Why "Gửi duyệt" failed, when no box of the send dialog explains it (UC 4.10 3c). `code` is the
 * partner's; `company` is the name of the working company, which the request would belong to.
 */
export const getCodeChangeSendErrorText = (
  error: unknown,
  { code, company }: { code: string; company: string },
  t: TTranslate,
): string => {
  if (hasErrorCode(error, EApiErrorCode.PartnerCodeChangePending)) {
    return t('codeChange.dialog.error.pending');
  }
  if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) {
    return formatCompanyInactive(company, t);
  }
  const record = t('record.partner', { code });
  return getPartnerErrorText(error, { record, command: 'changeCode' }, t);
};

/**
 * Why a withdrawal, an approval or a rejection failed. `company` is the name of the request's. The
 * last approval fails with `PARTNER_CODE_TAKEN` when another partner took the new code while the
 * request waited; the request still waits, and only a rejection closes it.
 */
export const getCodeChangeCommandErrorText = (
  error: unknown,
  company: string,
  t: TTranslate,
): string => {
  if (hasErrorCode(error, EApiErrorCode.PartnerCodeChangeDecided)) {
    return t('error.doneBySomeoneElse', { ns: 'common' });
  }
  if (hasErrorCode(error, EApiErrorCode.PartnerCodeTaken)) {
    return t('codeChange.notice.codeTaken');
  }
  if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) {
    return formatCompanyInactive(company, t);
  }
  return t(getErrorTextKey(error), { ns: 'common' });
};
