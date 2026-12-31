import { EApiErrorCode, EUserStandingKind } from '@finny/shared';

import { formatRoleName, formatVnDateTime, getErrorTextKey, hasErrorCode, isSaveLost } from '@/lib';

import type {
  ICreatedUser,
  ICreateUserInput,
  ITemporaryPasswordIssue,
  IUpdateUserInput,
  IUserDetail,
  IUserLockResult,
  IUserRoleLabel,
  IUserStanding,
} from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TUserFormInput, TUserFormValues } from './schemas';
import type { IUserNotice } from './types';

/** `t` of `useTranslation('user')`. */
type TTranslate = TFunction<'user'>;

const LIST_SEPARATOR = ', ';

/** Roles as the list names them: "Kế toán, Kế toán trưởng". */
export const formatUserRoles = (roles: IUserRoleLabel[], t: TFunction<'common'>): string =>
  roles.map(({ role, roleName }) => formatRoleName(role, roleName, t)).join(LIST_SEPARATOR);

/** A moment of the API as `dd/MM/yyyy HH:mm` in Vietnam time; empty when there is none. */
export const formatUserTime = (iso: string | null): string =>
  iso ? formatVnDateTime(new Date(iso)) : '';

/** When a temporary password stops working, as the messages write it: `HH:mm dd/MM/yyyy`. */
export const formatValidUntil = (iso: string): string => {
  const [day, time] = formatVnDateTime(new Date(iso)).split(' ');
  return `${time} ${day}`;
};

/**
 * The line under the name (Figma 739:87689): email, job title, department and the working
 * company, leaving out what the user has no employee record for there.
 */
export const formatUserSubtitle = (
  { email, jobTitle, departmentName }: IUserDetail,
  companyName: string | undefined,
): string => {
  const hasRecord = jobTitle !== null || departmentName !== null;
  return [email, jobTitle, departmentName, hasRecord ? companyName : null]
    .filter(Boolean)
    .join(' · ');
};

export const EMPTY_USER_FORM: TUserFormValues = {
  email: '',
  name: '',
  phone: '',
  defaultCompanyId: '',
  password: '',
};

export const isSameEmail = (one: string, other: string): boolean =>
  one.trim().toLowerCase() === other.trim().toLowerCase();

export const toUserFormValues = (user: IUserDetail): TUserFormValues => ({
  email: user.email,
  name: user.name,
  phone: user.phone ?? '',
  defaultCompanyId: user.defaultCompanyId ?? '',
  password: '',
});

/** A new account has no default company (FIN-01 QT-08). */
export const toCreateUserInput = ({ email, name, phone }: TUserFormInput): ICreateUserInput => ({
  email,
  name,
  phone,
});

export const toUpdateUserInput = (
  { email, name, phone, defaultCompanyId }: Omit<TUserFormInput, 'password'>,
  updatedAt: string,
): IUpdateUserInput => ({ email, name, phone, defaultCompanyId, updatedAt });

/** FIN-01 UC 4.4, step 5 of "add"; another sentence when the email could not be sent. */
export const composeCreatedText = (
  { name, email, validUntil, isMailed }: ICreatedUser,
  t: TTranslate,
): string =>
  isMailed
    ? t('form.created', { name, email, validUntil: formatValidUntil(validUntil) })
    : t('form.createdNotMailed', { name, email });

/** FIN-01 Bảng 3.6, "Sửa người dùng": the longer sentence when the email changed. */
export const composeSavedNotice = (
  { name }: IUserDetail,
  isEmailChanged: boolean,
  t: TTranslate,
): IUserNotice => ({
  tone: 'success',
  text: t(isEmailChanged ? 'form.savedWithEmail' : 'form.saved', { name }),
});

/** FIN-01 UC 4.4, step 3 of "issue a temporary password again". */
export const composeReissuedNotice = (
  { email, validUntil, isMailed }: ITemporaryPasswordIssue,
  t: TTranslate,
): IUserNotice =>
  isMailed
    ? {
        tone: 'success',
        text: t('reissue.done', { email, validUntil: formatValidUntil(validUntil) }),
      }
    : { tone: 'warning', text: t('reissue.notMailed', { email }) };

/** FIN-01 Bảng 3.6, "Mở khóa tài khoản". */
export const composeUnlockedNotice = (
  { name }: IUserDetail,
  { email, isMailed }: ITemporaryPasswordIssue,
  t: TTranslate,
): IUserNotice =>
  isMailed
    ? { tone: 'success', text: t('unlock.done', { name, email }) }
    : { tone: 'warning', text: t('unlock.notMailed', { name, email }) };

const formatStanding = (standing: IUserStanding, t: TTranslate): string =>
  t(`lock.standing.${standing.kind}.item`, {
    company: standing.companyName,
    department: standing.departmentName,
    source: standing.cashSourceLabel,
  });

/**
 * FIN-01 UC 4.5, 5a: one sentence per kind of record that still names the locked user, e.g.
 * "kế toán trưởng của Hoàn Long, kế toán trưởng của Mindra".
 */
const composeStandingNotices = (standings: IUserStanding[], t: TTranslate): IUserNotice[] =>
  [...new Set(standings.map(({ kind }) => kind))].map((kind) => {
    const items = standings
      .filter((standing) => standing.kind === kind)
      .map((standing) => formatStanding(standing, t))
      .join(LIST_SEPARATOR);
    return {
      tone: 'warning',
      text: t(`lock.standing.${kind}.sentence`, { items }),
      standings: standings.filter((standing) => standing.kind === kind),
      // The design draws a second line for a department head only.
      detail:
        kind === EUserStandingKind.DepartmentHead
          ? t('lock.standing.DEPARTMENT_HEAD.detail')
          : undefined,
    };
  });

/** FIN-01 UC 4.5, step 5 of "lock", then the sentences of 5a. */
export const composeLockedNotices = (
  { name }: IUserDetail,
  { endedSessionCount, standings }: IUserLockResult,
  t: TTranslate,
): IUserNotice[] => [
  {
    tone: 'success',
    text: t('lock.doneTitle'),
    detail: t('lock.done', { name, sessions: endedSessionCount }),
  },
  ...composeStandingNotices(standings, t),
];

/** FIN-01 UC 4.5, 2a and 2b: why the account cannot be locked by hand. */
export const composeLockBlockerNotices = (
  { name, lockBlockers }: IUserDetail,
  t: TTranslate,
): IUserNotice[] =>
  lockBlockers.map(({ kind, companyNames }) => ({
    tone: 'destructive',
    text: t(`lock.blocked.${kind}`, { name, companies: companyNames.join(LIST_SEPARATOR) }),
    detail: t('lock.blockedDetail'),
  }));

/** FIN-01 UC 4.5, step 1 of the emergency lock: the last part only for a last administrator. */
export const composeEmergencyLockQuestion = (
  { name, openSessionCount, lastAdministratorOf }: IUserDetail,
  t: TTranslate,
): string =>
  lastAdministratorOf.length === 0
    ? t('emergencyLock.confirm', { name, sessions: openSessionCount })
    : t('emergencyLock.confirmLastAdministrator', {
        name,
        sessions: openSessionCount,
        companies: lastAdministratorOf.join(LIST_SEPARATOR),
      });

/** The sentence the frame already shows for an inactive working company; it takes `company`. */
const COMPANY_INACTIVE_TEXT_KEY = 'common:company.inactiveNotice';

/** The screen showed a button the account no longer allows: someone changed it meanwhile. */
export const STALE_ACCOUNT_CODES: EApiErrorCode[] = [
  EApiErrorCode.CannotActOnSelf,
  EApiErrorCode.UserLocked,
  EApiErrorCode.UserNotLocked,
  EApiErrorCode.UserNotTempLocked,
  EApiErrorCode.UserEmergencyLocked,
  EApiErrorCode.EmergencyLockNotAllowed,
  EApiErrorCode.LastHolder,
];

/**
 * What to say about a refused action on an account, with its namespace. `doneCode`: the refusal that
 * means someone else has just done this very action (MSG-CHUNG-04, FIN-01 mục 6 dòng 12).
 */
export const getUserActionErrorTextKey = (error: unknown, doneCode?: EApiErrorCode): string => {
  if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) return COMPANY_INACTIVE_TEXT_KEY;
  if (doneCode && hasErrorCode(error, doneCode)) return 'common:error.doneBySomeoneElse';
  if (hasErrorCode(error, ...STALE_ACCOUNT_CODES)) return 'user:action.stale';
  return `common:${getErrorTextKey(error)}`;
};

/** What to say about a refused save of the form, with its namespace. Field errors aside. */
export const getUserSaveErrorTextKey = (error: unknown): string => {
  if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) return COMPANY_INACTIVE_TEXT_KEY;
  if (hasErrorCode(error, EApiErrorCode.EmailChangeForbidden)) return 'user:form.error.emailLocked';
  if (hasErrorCode(error, EApiErrorCode.DefaultCompanyNotAllowed)) {
    return 'user:form.error.defaultCompanyNotAllowed';
  }
  return isSaveLost(error) ? 'common:error.notSaved' : `common:${getErrorTextKey(error)}`;
};
