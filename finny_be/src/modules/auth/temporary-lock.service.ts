import { EApiErrorCode, EAuditAction, EAuditObjectType } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { TooManyLoginAttemptsException } from '../../common/exceptions/too-many-login-attempts.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { WRONG_PASSWORD_NOTICE_INTERVAL_MS, WRONG_PASSWORD_NOTICES } from './auth.rules';
import { ILock, LoginAttemptsService } from './login-attempts.service';
import { WorkingCompanyService } from './working-company.service';

export interface ILockTarget {
  email: string;
  emailHash: string;
  ip: string;
  userId: string | null;
  audit: IAuditContext;
}

/**
 * Locks a pair of email and IP address that is at the limit of wrong passwords, whether they were
 * typed at login or when asked for the password again (FIN-01 QT-05 e).
 */
@Injectable()
export class TemporaryLockService {
  private readonly maxAttempts: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
    config: ConfigService<TEnv, true>,
  ) {
    this.maxAttempts = config.get('LOGIN_MAX_ATTEMPTS', { infer: true });
  }

  /**
   * The lock, its audit line and the notice to the account owner are saved together, by the one
   * try that started the lock. `null`: the pair is not at the limit any more.
   */
  async start(target: ILockTarget): Promise<ILock | null> {
    const { lock, noticeId } = await this.prisma.serializable((tx) => this.lock(tx, target));
    if (noticeId) {
      this.notifications.dispatch(noticeId);
    }
    return lock;
  }

  private async lock(
    tx: Prisma.TransactionClient,
    { email, emailHash, ip, userId, audit }: ILockTarget,
  ): Promise<{ lock: ILock | null; noticeId: string | null }> {
    const lock = await this.loginAttempts.lock(tx, emailHash, ip);
    if (!lock?.isStarter) {
      return { lock, noticeId: null };
    }
    const lockedAt = new Date();
    const lockedUntil = lock.lockedUntil.toISOString();
    await this.auditLog.record(
      tx,
      // The system locks, not the person typing.
      { ...audit, actorId: null, companyId: null },
      {
        action: EAuditAction.TempLock,
        objectType: EAuditObjectType.User,
        // FIN-21, table 4.1 row 5: a temporary lock names no module.
        module: null,
        objectId: userId,
        companyId: null,
        relatedCompanyIds:
          userId === null ? [] : await this.workingCompany.findRoleCompanyIds(tx, userId),
        after: { email, ip, lockedUntil },
      },
    );
    if (userId === null) {
      return { lock, noticeId: null };
    }
    const isAlreadyTold = await this.notifications.hasRecent(
      tx,
      WRONG_PASSWORD_NOTICES,
      userId,
      new Date(lockedAt.getTime() - WRONG_PASSWORD_NOTICE_INTERVAL_MS),
    );
    if (isAlreadyTold) {
      return { lock, noticeId: null };
    }
    const noticeId = await this.notifications.record(tx, {
      kind: ENotificationKind.TemporaryLock,
      recipientUserId: userId,
      payload: {
        email,
        ip,
        maxAttempts: this.maxAttempts,
        lockedAt: lockedAt.toISOString(),
        lockedUntil,
      },
    });
    return { lock, noticeId };
  }

  toError(lock: ILock | null): AppException {
    // No lock left: a login from this pair went through meanwhile. The caller simply tries again.
    if (lock?.isStarter) {
      return new TooManyLoginAttemptsException(
        EApiErrorCode.LoginLockStarted,
        lock.lockedUntil,
        this.maxAttempts,
      );
    }
    return new TooManyLoginAttemptsException(
      EApiErrorCode.LoginLocked,
      lock?.lockedUntil ?? new Date(),
    );
  }
}
