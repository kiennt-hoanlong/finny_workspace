import { ECompanyRole } from './permission';

/** FIN-04 "Nguồn liên kết": how a person's Lark account came to be linked. */
export const ELarkLinkSource = {
  /** The person confirmed it: the only source that may sign in without a password. */
  Self: 'SELF',
  /** Finny matched the login email when it sent a notice: used to send notices only. */
  EmailMatch: 'EMAIL_MATCH',
} as const;

export type ELarkLinkSource = (typeof ELarkLinkSource)[keyof typeof ELarkLinkSource];

/** Why a link is no longer the person's current one. */
export const ELarkLinkEndReason = {
  Changed: 'CHANGED',
  UnlinkedBySelf: 'UNLINKED_BY_SELF',
  UnlinkedByAdmin: 'UNLINKED_BY_ADMIN',
  /** Someone else linked the same Lark account (an email match, or the owner was locked). */
  TakenOver: 'TAKEN_OVER',
} as const;

export type ELarkLinkEndReason = (typeof ELarkLinkEndReason)[keyof typeof ELarkLinkEndReason];

export const LARK_ID_MAX_LENGTH = 100;
export const LARK_NAME_MAX_LENGTH = 100;

/**
 * FIN-04 "Cách đăng nhập theo vai trò": someone who holds at least one role, and only these two,
 * signs in through Lark without a password. Any other role, at any company, asks for it.
 */
export const LARK_SIGN_IN_ROLES: readonly string[] = [ECompanyRole.Requester, ECompanyRole.Manager];

export const canRolesSignInByLark = (roles: readonly string[]): boolean =>
  roles.length > 0 && roles.every((role) => LARK_SIGN_IN_ROLES.includes(role));
