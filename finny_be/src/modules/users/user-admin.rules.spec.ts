import {
  composePermissionCode,
  EAuditModule,
  EPermissionAction,
  EUserAccountStatus,
} from '@finny/shared';
import {
  composeSearchPattern,
  computeUserActions,
  findWaitingPasswordEnd,
  hasValidTemporaryPassword,
  IUserActionsInput,
} from './user-admin.rules';

const cells = (...actions: EPermissionAction[]): string[] =>
  [EPermissionAction.View, ...actions].map((action) =>
    composePermissionCode(EAuditModule.Fin01, action),
  );

const NONE = {
  canEdit: false,
  canChangeEmail: false,
  canReissuePassword: false,
  canLock: false,
  canUnlock: false,
  isUnlockByDocumentOnly: false,
  canRemoveTempLock: false,
  canEmergencyLock: false,
  canEndSessions: false,
  canRemoveLarkLink: false,
};

const input = (over: Partial<IUserActionsInput>): IUserActionsInput => ({
  held: cells(EPermissionAction.Create, EPermissionAction.Update, EPermissionAction.Delete),
  status: EUserAccountStatus.Active,
  isSelf: false,
  isInScope: true,
  isCompanyInactive: false,
  isCallerActiveDirector: false,
  isTargetAdministrator: false,
  holdsEmailProtectedRole: false,
  isEmergencyLocked: false,
  hasLarkLink: false,
  ...over,
});

describe('what a caller may do on an account (FIN-01 Bảng 3.7)', () => {
  describe('"Kết thúc tất cả phiên" (UC 4.12, K1d)', () => {
    it('offers it with the Update cell on someone else of the working company', () => {
      expect(computeUserActions(input({})).canEndSessions).toBe(true);
    });

    it.each([
      ['on oneself (K1c is asked instead)', { isSelf: true }],
      ['on an account outside the working company', { isInScope: false }],
      ['at an inactive working company (QT-16.2)', { isCompanyInactive: true }],
      ['without the Update cell (K1b)', { held: cells() }],
    ])('leaves it out %s', (_case, over) => {
      expect(computeUserActions(input(over)).canEndSessions).toBe(false);
    });
  });

  it('gives an administrator edit, reissue and lock on an active account of someone else', () => {
    expect(computeUserActions(input({}))).toEqual({
      ...NONE,
      canEdit: true,
      canChangeEmail: true,
      canReissuePassword: true,
      canLock: true,
      canEndSessions: true,
    });
  });

  it('adds "remove temporary lock" on a temporarily locked account', () => {
    expect(computeUserActions(input({ status: EUserAccountStatus.TempLocked }))).toEqual({
      ...NONE,
      canEdit: true,
      canChangeEmail: true,
      canReissuePassword: true,
      canLock: true,
      canEndSessions: true,
      canRemoveTempLock: true,
    });
  });

  it('leaves only edit, unlock and ending sessions on a locked account (1c, C1a)', () => {
    expect(computeUserActions(input({ status: EUserAccountStatus.Locked }))).toEqual({
      ...NONE,
      canEdit: true,
      canChangeEmail: true,
      canUnlock: true,
      canEndSessions: true,
    });
  });

  describe('on an account locked in an emergency (M1b, QT-10a e)', () => {
    const lockedInEmergency = { status: EUserAccountStatus.Locked, isEmergencyLocked: true };

    it('has the document in the place of unlock, and the rest as on any locked account', () => {
      expect(computeUserActions(input(lockedInEmergency))).toEqual({
        ...NONE,
        canEdit: true,
        canChangeEmail: true,
        isUnlockByDocumentOnly: true,
        canEndSessions: true,
      });
    });

    it.each([
      ['who only views (E13)', { held: cells() }],
      ['who may edit but not unlock', { held: cells(EPermissionAction.Update) }],
      ['whose working company does not administer the account (E13)', { isInScope: false }],
    ])('says nothing about it to someone %s', (_who, over) => {
      expect(computeUserActions(input({ ...lockedInEmergency, ...over }))).toMatchObject({
        canUnlock: false,
        isUnlockByDocumentOnly: false,
      });
    });

    it('does not look at a mark left on an account that is not locked (E18)', () => {
      expect(computeUserActions(input({ isEmergencyLocked: true }))).toEqual(
        computeUserActions(input({})),
      );
    });
  });

  it('offers neither lock nor reissue on the own account (1a, C1c)', () => {
    expect(computeUserActions(input({ isSelf: true }))).toEqual({
      ...NONE,
      canEdit: true,
      canChangeEmail: true,
    });
  });

  it('makes the email read-only for a director, chief accountant or accountant (3e)', () => {
    const actions = computeUserActions(input({ holdsEmailProtectedRole: true }));

    expect(actions.canEdit).toBe(true);
    expect(actions.canChangeEmail).toBe(false);
  });

  describe('at an inactive working company (QT-16.3 b)', () => {
    it('keeps what still runs there: the change of email, reissue, lock and unlock', () => {
      expect(computeUserActions(input({ isCompanyInactive: true }))).toEqual({
        ...NONE,
        canEdit: true,
        canChangeEmail: true,
        canReissuePassword: true,
        canLock: true,
      });
      expect(
        computeUserActions(input({ isCompanyInactive: true, status: EUserAccountStatus.Locked })),
      ).toMatchObject({ canUnlock: true });
    });

    it('does not offer to remove a temporary lock, which the route refuses there', () => {
      const actions = computeUserActions(
        input({ isCompanyInactive: true, status: EUserAccountStatus.TempLocked }),
      );

      expect(actions.canRemoveTempLock).toBe(false);
      expect(actions.canLock).toBe(true);
    });

    it('does not offer to edit when not even the email could change', () => {
      expect(
        computeUserActions(input({ isCompanyInactive: true, holdsEmailProtectedRole: true })),
      ).toMatchObject({ canEdit: false, canChangeEmail: false, canReissuePassword: true });
    });
  });

  it('gives nothing to someone who only views (QT-31.3)', () => {
    expect(computeUserActions(input({ held: cells() }))).toEqual(NONE);
  });

  it('follows each cell on its own, and needs the View cell with it', () => {
    expect(computeUserActions(input({ held: cells(EPermissionAction.Update) }))).toMatchObject({
      canEdit: true,
      canLock: false,
    });
    expect(computeUserActions(input({ held: cells(EPermissionAction.Delete) }))).toMatchObject({
      canEdit: false,
      canLock: true,
    });
    const withoutView = [composePermissionCode(EAuditModule.Fin01, EPermissionAction.Delete)];
    expect(computeUserActions(input({ held: withoutView }))).toEqual(NONE);
  });

  it('gives nothing but the emergency lock on an account outside the working company', () => {
    expect(
      computeUserActions(
        input({ isInScope: false, isCallerActiveDirector: true, isTargetAdministrator: true }),
      ),
    ).toEqual({ ...NONE, canEmergencyLock: true });
  });

  it.each([
    ['the caller is no active director', { isCallerActiveDirector: false }],
    ['the account holds no administrator role', { isTargetAdministrator: false }],
    ['the account is the own one', { isSelf: true }],
    ['the account is locked already', { status: EUserAccountStatus.Locked }],
  ])('has no emergency lock when %s (K1a)', (_case, over) => {
    const actions = computeUserActions(
      input({ held: [], isCallerActiveDirector: true, isTargetAdministrator: true, ...over }),
    );

    expect(actions.canEmergencyLock).toBe(false);
  });
});

describe('user administration rules', () => {
  it('searches for the typed text anywhere, taking % _ and \\ as plain characters', () => {
    expect(composeSearchPattern('thanh')).toBe('%thanh%');
    expect(composeSearchPattern('50%_a\\b')).toBe('%50\\%\\_a\\\\b%');
    expect(composeSearchPattern(undefined)).toBeNull();
    expect(composeSearchPattern('')).toBeNull();
  });

  it('knows a temporary password that still works', () => {
    const now = new Date('2027-01-05T02:15:00.000Z');
    const later = new Date('2027-01-05T02:15:00.001Z');

    expect(
      hasValidTemporaryPassword({ mustChangePassword: true, tempPasswordUntil: later }, now),
    ).toBe(true);
    expect(
      hasValidTemporaryPassword({ mustChangePassword: true, tempPasswordUntil: now }, now),
    ).toBe(false);
    expect(
      hasValidTemporaryPassword({ mustChangePassword: false, tempPasswordUntil: later }, now),
    ).toBe(false);
    expect(
      hasValidTemporaryPassword({ mustChangePassword: true, tempPasswordUntil: null }, now),
    ).toBe(false);
  });

  describe('"Gỡ liên kết Lark" (FIN-01 UC 4.5, Luồng gỡ liên kết Lark)', () => {
    // A cell counts with View of its module, as everywhere.
    const REMOVE = [EPermissionAction.View, EPermissionAction.Delete].map((action) =>
      composePermissionCode(EAuditModule.Fin04, action),
    );
    const offered = (over: Partial<IUserActionsInput>): boolean =>
      computeUserActions(input({ held: REMOVE, hasLarkLink: true, ...over })).canRemoveLarkLink;

    it('is offered on a linked account the caller administers with Delete of FIN-04', () => {
      expect(offered({})).toBe(true);
    });

    it('is offered whatever the state of the account and of the company (QT-16.3 b)', () => {
      expect(offered({ status: EUserAccountStatus.Locked, isCompanyInactive: true })).toBe(true);
    });

    it.each([
      ['there is no link', { hasLarkLink: false }],
      ['the account is the caller’s own', { isSelf: true }],
      ['the account is out of the caller’s scope', { isInScope: false }],
      ['the caller holds Delete of FIN-01 alone', { held: cells(EPermissionAction.Delete) }],
    ])('is not offered when %s', (_case, over) => {
      expect(offered(over)).toBe(false);
    });
  });

  it('gives the end of a temporary password only while the account waits for it (H58, E49)', () => {
    const tempPasswordUntil = new Date('2026-12-24T09:47:00.000Z');
    const waiting = {
      status: EUserAccountStatus.Active,
      mustChangePassword: true,
      tempPasswordUntil,
    };

    expect(findWaitingPasswordEnd(waiting)).toBe(tempPasswordUntil);
    expect(findWaitingPasswordEnd({ ...waiting, status: EUserAccountStatus.TempLocked })).toBe(
      tempPasswordUntil,
    );
    expect(findWaitingPasswordEnd({ ...waiting, status: EUserAccountStatus.Locked })).toBeNull();
    expect(findWaitingPasswordEnd({ ...waiting, mustChangePassword: false })).toBeNull();
    expect(findWaitingPasswordEnd({ ...waiting, tempPasswordUntil: null })).toBeNull();
  });
});
