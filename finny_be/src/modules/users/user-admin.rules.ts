import {
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
  EUserAccountStatus,
  hasPermission,
  IUserActions,
} from '@finny/shared';

/** FIN-01 QT-04 g: an administrator cannot change the email of someone holding one of these. */
export const EMAIL_PROTECTED_ROLES = [
  ECompanyRole.Ceo,
  ECompanyRole.ChiefAccountant,
  ECompanyRole.Accountant,
] as const;

export interface IUserActionsInput {
  /** The cells the caller holds at the working company. */
  held: readonly string[];
  status: EUserAccountStatus;
  isSelf: boolean;
  /** The account is one the caller administers from the working company. */
  isInScope: boolean;
  /** The working company is inactive: only the account matters of QT-16.3 b still run. */
  isCompanyInactive: boolean;
  isCallerActiveDirector: boolean;
  isTargetAdministrator: boolean;
  holdsEmailProtectedRole: boolean;
  /** The mark of the account. It says nothing unless the account is locked. */
  isEmergencyLocked: boolean;
  /** The account is linked to a Lark account. */
  hasLarkLink: boolean;
}

/**
 * The buttons of the user page (FIN-01 Bảng 3.7, UC 4.4 C1a to C1c, UC 4.5 1a, 1c, K1a). The
 * routes check the same things again; this only keeps a button from showing that would be refused.
 */
export const computeUserActions = ({
  held,
  status,
  isSelf,
  isInScope,
  isCompanyInactive,
  isCallerActiveDirector,
  isTargetAdministrator,
  holdsEmailProtectedRole,
  isEmergencyLocked,
  hasLarkLink,
}: IUserActionsInput): IUserActions => {
  const may = (action: EPermissionAction): boolean =>
    isInScope && hasPermission(held, EAuditModule.Fin01, action);
  const isLocked = status === EUserAccountStatus.Locked;
  const canUpdate = may(EPermissionAction.Update);
  const canRemove = may(EPermissionAction.Delete);
  const canChangeEmail = canUpdate && !holdsEmailProtectedRole;
  return {
    // From an inactive company the email is all an edit may change.
    canEdit: canUpdate && (!isCompanyInactive || canChangeEmail),
    canChangeEmail,
    canReissuePassword: canUpdate && !isSelf && !isLocked,
    canLock: canRemove && !isSelf && !isLocked,
    canUnlock: canRemove && isLocked && !isEmergencyLocked,
    // M1b takes the place of the button, so it is for whoever would have the button.
    isUnlockByDocumentOnly: canRemove && isLocked && isEmergencyLocked,
    canRemoveTempLock: canRemove && !isCompanyInactive && status === EUserAccountStatus.TempLocked,
    canEmergencyLock: isCallerActiveDirector && isTargetAdministrator && !isSelf && !isLocked,
    // Ending sessions needs an active working company (QT-16.2); one's own go through K1c.
    canEndSessions: canUpdate && !isSelf && !isCompanyInactive,
    // Whatever the state of the account or of the company, as locking (QT-16.3 b); one's own
    // link is removed on the screen of FIN-04.
    canRemoveLarkLink:
      isInScope &&
      hasPermission(held, EAuditModule.Fin04, EPermissionAction.Delete) &&
      !isSelf &&
      hasLarkLink,
  };
};

/** A LIKE pattern that finds the typed text anywhere; `null` when nothing was typed. */
export const composeSearchPattern = (typed: string | undefined): string | null =>
  typed ? `%${typed.replace(/[\\%_]/g, '\\$&')}%` : null;

export const hasValidTemporaryPassword = (
  account: { mustChangePassword: boolean; tempPasswordUntil: Date | null },
  now: Date = new Date(),
): boolean =>
  account.mustChangePassword &&
  account.tempPasswordUntil !== null &&
  account.tempPasswordUntil.getTime() > now.getTime();

/**
 * When the temporary password an account still waits to use stops working (FIN-01 UC 4.4, step 1 of
 * "view"), past or not. A locked account waits for none: an unlock sends a new one (Bảng 3.7).
 */
export const findWaitingPasswordEnd = ({
  status,
  mustChangePassword,
  tempPasswordUntil,
}: {
  status: EUserAccountStatus;
  mustChangePassword: boolean;
  tempPasswordUntil: Date | null;
}): Date | null =>
  mustChangePassword && status !== EUserAccountStatus.Locked ? tempPasswordUntil : null;
