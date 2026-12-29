import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EAuditRejectionReason,
  ELastHolderKind,
  IUserLockResult,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, SessionEndReason, UserStatus } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { matchStatusMove, RecordVersionsService } from '../access-control/record-versions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { LoginFailureWindowService } from '../auth/login-failure-window.service';
import { PasswordConfirmationService } from '../auth/password-confirmation.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { CustodianNoticesService } from '../custodians/custodian-notices.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { SessionsService } from '../sessions/sessions.service';
import { TemporaryPasswordMailService } from './temporary-password-mail.service';
import { TemporaryPasswordService } from './temporary-password.service';
import { userRefusal } from './user-admin.errors';
import { ITemporaryPasswordIssueView } from './user-admin.view';
import { composeUserEntry, composeUserRejection } from './user-audit';
import { UserCredentialsService } from './user-credentials.service';
import { ADMINISTRATOR_WHERE, UserScopeService } from './user-scope.service';
import { UserStandingService } from './user-standing.service';

type TLockAction = typeof EAuditAction.Update | typeof EAuditAction.EmergencyLock;

interface ILockedAccount {
  email: string;
  updatedAt: Date;
  isEmergencyLocked: boolean;
}

interface ILockOutcome extends IUserLockResult {
  /** Whose recent login failures go once the lock is saved. */
  email: string;
  noticeIds: string[];
}

interface ILockRequest {
  id: string;
  actorId: string;
  /** How the control notice names who locked. */
  actor: string;
  audit: IAuditContext;
}

/**
 * Locking and unlocking accounts (FIN-01 UC 4.5, sequence diagram 6). An account is never deleted
 * (QT-09). Each change is saved with its audit line and its notices in one transaction; mails
 * leave after it.
 */
@Injectable()
export class UserLocksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: UserScopeService,
    private readonly standing: UserStandingService,
    private readonly credentials: UserCredentialsService,
    private readonly temporaryPasswords: TemporaryPasswordService,
    private readonly passwordMail: TemporaryPasswordMailService,
    private readonly sessions: SessionsService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly failureWindow: LoginFailureWindowService,
    private readonly passwordConfirmation: PasswordConfirmationService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
    private readonly custodians: CustodianNoticesService,
    private readonly versions: RecordVersionsService,
  ) {}

  /**
   * The manual lock. Whether the user is the last active administrator or director of a company
   * is read in the very transaction that locks, a serializable one: of two administrators locking
   * each other at the same instant, one is refused (QT-11a).
   */
  async lock(
    user: IAuthUser,
    id: string,
    audit: IAuditContext,
    path: string,
  ): Promise<IUserLockResult> {
    if (id === user.id) {
      throw userRefusal.onSelf();
    }
    await this.scope.assertChangeable(user, id);
    const request = {
      id,
      actorId: user.id,
      actor: await this.scope.findActorName(user),
      audit,
    };
    try {
      const { email, noticeIds, ...result } = await this.prisma.serializable(async (tx) => {
        if ((await this.standing.findLastHolders(tx, id)).length > 0) {
          // Thrown to roll the transaction back; logged as refused once outside of it.
          throw userRefusal.lastHolder();
        }
        return this.lockIn(tx, request, EAuditAction.Update);
      });
      await this.failureWindow.forget([email]);
      this.notifications.dispatchAll(noticeIds);
      return result;
    } catch (error) {
      if (error instanceof AppException && error.code === EApiErrorCode.LastHolder) {
        await this.auditLog.recordRejection(
          audit,
          composeUserRejection(id, {
            path,
            attempted: 'lock the last active administrator or director of a company',
            reason: EAuditRejectionReason.LastHolder,
          }),
        );
      }
      throw error;
    }
  }

  /**
   * The emergency lock of QT-10a: no cell of the matrix is asked for and the last-holder rule does
   * not apply. The caller must be an active director somewhere and the account must hold the
   * administrator role somewhere (K1a); only then is the caller's password checked (QT-03b).
   */
  async lockInEmergency(
    user: IAuthUser,
    id: string,
    request: { confirmPassword: string | undefined; audit: IAuditContext; path: string },
  ): Promise<IUserLockResult> {
    const { audit } = request;
    const isAllowed =
      id !== user.id &&
      (await this.scope.isActiveDirector(user.id)) &&
      (await this.scope.isAdministrator(id));
    if (!isAllowed) {
      await this.auditLog.recordRejection(
        audit,
        composeUserRejection(id, {
          path: request.path,
          attempted: 'emergency lock',
          reason: EAuditRejectionReason.MissingPermission,
        }),
      );
      throw userRefusal.emergencyLockNotAllowed();
    }
    await this.passwordConfirmation.confirm(user, request.confirmPassword, audit);
    const lock = { id, actorId: user.id, actor: await this.scope.findActorName(user), audit };
    // Serializable, so the companies named as left without an administrator are those of the
    // moment the lock is saved.
    const { email, noticeIds, ...result } = await this.prisma.serializable((tx) =>
      this.lockIn(tx, lock, EAuditAction.EmergencyLock),
    );
    await this.failureWindow.forget([email]);
    this.notifications.dispatchAll(noticeIds);
    return result;
  }

  /**
   * Opens a locked account again with a new temporary password (QT-10 e). Refused for an account
   * locked in an emergency (M1b, QT-10a e) and while the owner has resigned everywhere (M1a), in
   * the statement that unlocks.
   */
  async unlock(
    user: IAuthUser,
    id: string,
    audit: IAuditContext,
  ): Promise<ITemporaryPasswordIssueView> {
    await this.scope.assertChangeable(user, id);
    const password = await this.temporaryPasswords.create();
    const actor = await this.scope.findActorName(user);
    const saved = await this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({
        where: { id },
        select: { email: true, name: true, status: true, lockedAt: true, lockedById: true },
      });
      if (!before) {
        throw new NotFoundException('User not found');
      }
      if (!(await this.credentials.unlock(tx, id, password))) {
        return this.settleUnlocked(tx, id, audit);
      }
      await this.loginAttempts.clear(tx, [before.email]);
      const recipients = await this.controlRecipients.findForAccountChange(tx, id);
      const noticeIds = await this.notifications.recordForAll(tx, recipients, {
        kind: ENotificationKind.AccountUnlockedControl,
        payload: { actor, accountName: before.name, at: new Date().toISOString() },
      });
      await this.auditLog.record(
        tx,
        audit,
        composeUserEntry(EAuditAction.Update, id, {
          relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, id),
          before: {
            status: UserStatus.LOCKED,
            lockedAt: before.lockedAt,
            lockedById: before.lockedById,
          },
          after: {
            status: UserStatus.ACTIVE,
            lockedAt: null,
            lockedById: null,
            mustChangePassword: true,
            tempPasswordUntil: password.validUntil.toISOString(),
          },
        }),
      );
      return { email: before.email, noticeIds };
    });
    if ('validUntil' in saved) {
      return saved;
    }
    await this.failureWindow.forget([saved.email]);
    const isMailed = await this.passwordMail.send({
      userId: id,
      email: saved.email,
      password: password.password,
      validUntil: password.validUntil,
    });
    this.notifications.dispatchAll(saved.noticeIds);
    return { email: saved.email, validUntil: password.validUntil, isMailed };
  }

  /**
   * No unlock went through. The account is read again: another unlock may have gone through since
   * the first read, and whoever made it is answered as then (FIN-01 mục 6 dòng 12). An emergency
   * lock comes before a resignation, which HR could undo without the account becoming one to
   * unlock here.
   */
  private async settleUnlocked(
    tx: Prisma.TransactionClient,
    id: string,
    audit: IAuditContext,
  ): Promise<ITemporaryPasswordIssueView> {
    const now = await tx.user.findUniqueOrThrow({
      where: { id },
      select: {
        email: true,
        status: true,
        isEmergencyLocked: true,
        tempPasswordUntil: true,
        updatedAt: true,
      },
    });
    if (now.status === UserStatus.LOCKED) {
      throw now.isEmergencyLocked ? userRefusal.emergencyLocked() : userRefusal.resigned();
    }
    await this.versions.settleDone(
      tx,
      {
        objectType: EAuditObjectType.User,
        objectId: id,
        actions: [EAuditAction.Update],
        updatedAt: now.updatedAt,
      },
      audit,
      {
        match: matchStatusMove(UserStatus.LOCKED, UserStatus.ACTIVE),
        alreadyDone: userRefusal.notLocked,
      },
    );
    if (now.tempPasswordUntil === null) {
      // Its owner has signed in and chosen a password since: there is nothing left to tell of.
      throw userRefusal.notLocked();
    }
    return {
      email: now.email,
      validUntil: now.tempPasswordUntil,
      isMailed: !(await this.notifications.hasTemporaryPasswordFailed(tx, id, now.updatedAt)),
    };
  }

  /**
   * FIN-01 mục 6 dòng 12: locked already. Whoever locked it the same way is told it is locked;
   * nobody is told a second time, and no session is left to end.
   */
  private async settleLocked(
    tx: Prisma.TransactionClient,
    { id, audit, account }: { id: string; audit: IAuditContext; account: ILockedAccount },
    action: TLockAction,
  ): Promise<ILockOutcome> {
    if (account.isEmergencyLocked !== (action === EAuditAction.EmergencyLock)) {
      throw userRefusal.locked();
    }
    await this.versions.settleDone(
      tx,
      {
        objectType: EAuditObjectType.User,
        objectId: id,
        actions: [EAuditAction.Update, EAuditAction.EmergencyLock],
        updatedAt: account.updatedAt,
      },
      audit,
      {
        // The lock that holds now, whoever made it and however.
        match: { after: { path: ['status'], equals: UserStatus.LOCKED } },
        alreadyDone: userRefusal.locked,
      },
    );
    return {
      email: account.email,
      endedSessionCount: 0,
      standings: await this.standing.findStandings(tx, id),
      noticeIds: [],
    };
  }

  /**
   * What every lock does (QT-10 a): the account goes to LOCKED in one statement that only matches
   * while it is not, its sessions end, its temporary locks and counts go (QT-05 h), the owner is
   * mailed and the directors are told. Uses only `tx`: it runs inside a serializable transaction.
   */
  private async lockIn(
    tx: Prisma.TransactionClient,
    { id, actorId, actor, audit }: ILockRequest,
    action: TLockAction,
  ): Promise<ILockOutcome> {
    const isEmergency = action === EAuditAction.EmergencyLock;
    // Read before the lock: afterwards the account no longer counts as an active holder.
    const lastHolders = isEmergency ? await this.standing.findLastHolders(tx, id) : [];
    const lockedAt = new Date();
    const { count } = await tx.user.updateMany({
      where: { id, status: UserStatus.ACTIVE, ...(isEmergency ? ADMINISTRATOR_WHERE : {}) },
      // Written by every lock, so a mark left from an earlier one cannot outlive it.
      data: {
        status: UserStatus.LOCKED,
        lockedAt,
        lockedById: actorId,
        isEmergencyLocked: isEmergency,
      },
    });
    const account = await tx.user.findUniqueOrThrow({
      where: { id },
      select: { email: true, name: true, updatedAt: true, isEmergencyLocked: true },
    });
    if (count === 0) {
      return this.settleLocked(tx, { id, audit, account }, action);
    }
    const endedSessionCount = await this.sessions.countOpenOf(id, tx);
    await this.sessions.endAllOf(
      id,
      { reason: SessionEndReason.ACCOUNT_LOCKED, endedById: actorId },
      tx,
    );
    await this.loginAttempts.clear(tx, [account.email]);
    const at = lockedAt.toISOString();
    const noticeIds = [
      await this.notifications.record(tx, {
        kind: ENotificationKind.AccountLocked,
        recipientUserId: id,
        payload: { at, isEmergency },
      }),
    ];
    const change = { actor, accountName: account.name, at };
    if (isEmergency) {
      const recipients = await this.controlRecipients.findForEmergencyLock(tx, id);
      const companiesWithoutAdministrator =
        lastHolders.find(({ kind }) => kind === ELastHolderKind.Administrator)?.companyNames ?? [];
      noticeIds.push(
        ...(await this.notifications.recordForAll(tx, recipients, {
          kind: ENotificationKind.EmergencyLockControl,
          payload: { ...change, companiesWithoutAdministrator },
        })),
      );
    } else {
      const recipients = await this.controlRecipients.findForAccountChange(tx, id);
      noticeIds.push(
        ...(await this.notifications.recordForAll(tx, recipients, {
          kind: ENotificationKind.AccountLockedControl,
          payload: change,
        })),
      );
    }
    // UC 4.5 bước 5a, FIN-01 QT-37.3 d: the cash sources the account keeps need a new custodian.
    noticeIds.push(...(await this.custodians.recordIneligible(tx, id)));
    const standings = await this.standing.findStandings(tx, id);
    await this.auditLog.record(
      tx,
      audit,
      composeUserEntry(action, id, {
        relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, id),
        before: { status: UserStatus.ACTIVE, lockedAt: null, lockedById: null },
        after: {
          status: UserStatus.LOCKED,
          lockedAt: at,
          lockedById: actorId,
          isEmergencyLocked: isEmergency,
        },
      }),
    );
    return { email: account.email, endedSessionCount, standings, noticeIds };
  }
}
