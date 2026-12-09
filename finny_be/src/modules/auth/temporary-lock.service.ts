import { EApiErrorCode, EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { TooManyLoginAttemptsException } from '../../common/exceptions/too-many-login-attempts.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ILock, LoginAttemptsService } from './login-attempts.service';
import { WorkingCompanyService } from './working-company.service';

export const TEMP_LOCK_NOTICE_KIND = 'TEMP_LOCK';

/** An account gets at most one temporary-lock notice in this long (FIN-01 QT-05 b). */
const NOTICE_INTERVAL_MS = 60 * 60 * 1000;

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
  constructor(
    private readonly prisma: PrismaService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * The lock, its audit line and the notice to the account owner are saved together, by the one
   * try that started the lock. `null`: the pair is not at the limit any more.
   */
  start({ email, emailHash, ip, userId, audit }: ILockTarget): Promise<ILock | null> {
    return this.prisma.serializable(async (tx) => {
      const lock = await this.loginAttempts.lock(tx, emailHash, ip);
      if (!lock?.isStarter) {
        return lock;
      }
      const lockedUntil = lock.lockedUntil.toISOString();
      await this.auditLog.record(
        tx,
        // The system locks, not the person typing.
        { ...audit, actorId: null, companyId: null },
        {
          action: EAuditAction.TempLock,
          objectType: EAuditObjectType.User,
          module: EAuditModule.Fin01,
          objectId: userId,
          companyId: null,
          relatedCompanyIds:
            userId === null ? [] : await this.workingCompany.findRoleCompanyIds(tx, userId),
          after: { email, ip, lockedUntil },
        },
      );
      if (userId !== null) {
        const recentNotices = await tx.notificationOutbox.count({
          where: {
            kind: TEMP_LOCK_NOTICE_KIND,
            recipientUserIds: { has: userId },
            createdAt: { gt: new Date(Date.now() - NOTICE_INTERVAL_MS) },
          },
        });
        if (recentNotices === 0) {
          await tx.notificationOutbox.create({
            data: {
              kind: TEMP_LOCK_NOTICE_KIND,
              recipientUserIds: [userId],
              payload: { email, ip, lockedUntil },
            },
          });
        }
      }
      return lock;
    });
  }

  toError(lock: ILock | null): AppException {
    // No lock left: a login from this pair went through meanwhile. The caller simply tries again.
    return new TooManyLoginAttemptsException(
      lock?.isStarter ? EApiErrorCode.LoginLockStarted : EApiErrorCode.LoginLocked,
      lock?.lockedUntil ?? new Date(),
    );
  }
}
