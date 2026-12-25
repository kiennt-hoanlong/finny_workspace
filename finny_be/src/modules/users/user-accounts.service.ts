import { EAuditAction } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { SessionEndReason, UserStatus } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { LoginFailureWindowService } from '../auth/login-failure-window.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { SessionsService } from '../sessions/sessions.service';
import { CreateUserDto } from './dto/create-user.dto';
import { TemporaryPasswordMailService } from './temporary-password-mail.service';
import { TemporaryPasswordService } from './temporary-password.service';
import { orEmailTaken, userRefusal } from './user-admin.errors';
import { ICreatedUserView, ITemporaryPasswordIssueView } from './user-admin.view';
import { composeUserEntry } from './user-audit';
import { UserCredentialsService } from './user-credentials.service';
import { UserScopeService } from './user-scope.service';

/**
 * Adding a user, reissuing a temporary password and removing a temporary lock (FIN-01 UC 4.4 and
 * 4.5, sequence diagrams 5 and 12). Each change is saved with its audit line and its notices in
 * one transaction; mails leave after it.
 */
@Injectable()
export class UserAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: UserScopeService,
    private readonly credentials: UserCredentialsService,
    private readonly temporaryPasswords: TemporaryPasswordService,
    private readonly passwordMail: TemporaryPasswordMailService,
    private readonly sessions: SessionsService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly failureWindow: LoginFailureWindowService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Diagram 5: the account, its temporary password, the audit line, the notice to the director. */
  async create(
    user: IAuthUser,
    dto: CreateUserDto,
    audit: IAuditContext,
  ): Promise<ICreatedUserView> {
    // Hashed before the transaction: it is slow on purpose.
    const password = await this.temporaryPasswords.create();
    const actor = await this.scope.findActorName(user);
    const saved = await orEmailTaken(() =>
      this.prisma.$transaction(async (tx) => {
        const account = await this.credentials.create(
          tx,
          { email: dto.email, name: dto.name, phone: dto.phone },
          password,
        );
        await this.loginAttempts.clear(tx, [account.email]);
        const recipients = await this.controlRecipients.findForNewAccount(tx);
        const noticeIds = await this.notifications.recordForAll(tx, recipients, {
          kind: ENotificationKind.AccountCreated,
          payload: {
            actor,
            email: account.email,
            accountName: account.name,
            at: new Date().toISOString(),
          },
        });
        const { id, ...after } = account;
        await this.auditLog.record(
          tx,
          audit,
          composeUserEntry(EAuditAction.Create, id, { after, relatedCompanyIds: [] }),
        );
        return { account, noticeIds };
      }),
    );
    const { id, email, name } = saved.account;
    await this.failureWindow.forget([email]);
    const isMailed = await this.passwordMail.send({
      userId: id,
      email,
      password: password.password,
      validUntil: password.validUntil,
    });
    this.notifications.dispatchAll(saved.noticeIds);
    return { id, email, name, validUntil: password.validUntil, isMailed };
  }

  /** Diagram 12, "Cấp lại mật khẩu tạm". Not on a locked account (C1a) nor on the own one (C1c). */
  async reissueTemporaryPassword(
    user: IAuthUser,
    id: string,
    audit: IAuditContext,
  ): Promise<ITemporaryPasswordIssueView> {
    if (id === user.id) {
      throw userRefusal.onSelf();
    }
    await this.scope.assertChangeable(user, id);
    const password = await this.temporaryPasswords.create();
    const actor = await this.scope.findActorName(user);
    const saved = await this.prisma.$transaction(async (tx) => {
      const replaced = await this.credentials.issueTemporaryPassword(tx, id, password);
      if (!replaced) {
        throw userRefusal.locked();
      }
      const account = await tx.user.findUniqueOrThrow({
        where: { id },
        select: { email: true, name: true },
      });
      await this.loginAttempts.clear(tx, [account.email]);
      await this.sessions.endAllOf(
        id,
        { reason: SessionEndReason.PASSWORD_RESET, endedById: user.id },
        tx,
      );
      const recipients = await this.controlRecipients.findForAccountChange(tx, id);
      const noticeIds = await this.notifications.recordForAll(tx, recipients, {
        kind: ENotificationKind.TemporaryPasswordReissued,
        payload: { actor, accountName: account.name, at: new Date().toISOString() },
      });
      await this.auditLog.record(
        tx,
        audit,
        composeUserEntry(EAuditAction.Update, id, {
          relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, id),
          before: { tempPasswordUntil: replaced.previousValidUntil?.toISOString() ?? null },
          after: { tempPasswordUntil: password.validUntil.toISOString(), mustChangePassword: true },
        }),
      );
      return { email: account.email, noticeIds };
    });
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

  /** Diagram 12, "Gỡ khóa tạm": every temporary lock of the email, at every IP address. */
  async removeTemporaryLock(user: IAuthUser, id: string, audit: IAuditContext): Promise<void> {
    await this.scope.assertChangeable(user, id);
    const actor = await this.scope.findActorName(user);
    const { email, noticeIds } = await this.prisma.$transaction(async (tx) => {
      const account = await tx.user.findUnique({
        where: { id },
        select: { email: true, name: true, status: true },
      });
      // One statement both checks that a pair is locked now and removes: see `removeLocks`.
      const removed =
        account?.status === UserStatus.ACTIVE
          ? await this.loginAttempts.removeLocks(tx, account.email)
          : [];
      if (!account || removed.length === 0) {
        throw userRefusal.notTemporarilyLocked();
      }
      const recipients = await this.controlRecipients.findForDirectorChange(tx, id);
      const recorded = await this.notifications.recordForAll(tx, recipients, {
        kind: ENotificationKind.TemporaryLockRemovedControl,
        payload: { actor, accountName: account.name, at: new Date().toISOString() },
      });
      await this.auditLog.record(
        tx,
        audit,
        composeUserEntry(EAuditAction.Update, id, {
          relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, id),
          before: {
            temporaryLocks: removed.map(({ ip, lockedUntil }) => ({
              ip,
              lockedUntil: lockedUntil.toISOString(),
            })),
          },
          after: { temporaryLocks: [] },
        }),
      );
      return { email: account.email, noticeIds: recorded };
    });
    await this.failureWindow.forget([email]);
    this.notifications.dispatchAll(noticeIds);
  }
}
