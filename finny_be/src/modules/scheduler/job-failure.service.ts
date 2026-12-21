import { EAuditAction, EAuditObjectType, EAuditSource, ECompanyRole } from '@finny/shared';
import { Injectable, Logger } from '@nestjs/common';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';

/**
 * QT-43.6a b, Bảng 3.3d: a failed job is logged, so it reaches the monthly report of the root
 * company, and mailed to the administrators of the root company (the directors of the group when it
 * has none).
 */
@Injectable()
export class JobFailureService {
  private readonly logger = new Logger(JobFailureService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
  ) {}

  /** `title` is what the mail calls the job, when its name alone says too little. */
  async record(jobName: string, error: unknown, title = jobName): Promise<void> {
    try {
      const noticeIds = await this.prisma.$transaction(async (tx) => {
        const root = await tx.company.findFirstOrThrow({
          where: { parentCompanyId: null },
          select: { id: true },
        });
        const administrators = await tx.userCompanyRole.findMany({
          where: { companyId: root.id, role: ECompanyRole.CompanyAdmin, user: ACTIVE_USER_WHERE },
          select: { userId: true },
        });
        const recipients =
          administrators.length > 0
            ? administrators.map(({ userId }) => userId)
            : (
                await tx.userCompanyRole.findMany({
                  where: { role: ECompanyRole.Ceo, user: ACTIVE_USER_WHERE },
                  distinct: ['userId'],
                  select: { userId: true },
                })
              ).map(({ userId }) => userId);
        const ids = await this.notifications.recordForAll(tx, recipients, {
          kind: ENotificationKind.JobFailed,
          payload: { jobName: title, at: new Date().toISOString() },
        });
        await this.auditLog.record(tx, composeSystemAuditContext(EAuditSource.Schedule), {
          action: EAuditAction.JobFailed,
          objectType: EAuditObjectType.ScheduledJob,
          objectId: jobName,
          companyId: root.id,
          after: { job: title, error: error instanceof Error ? error.message : String(error) },
        });
        return ids;
      });
      this.notifications.dispatchAll(noticeIds);
    } catch (reportError) {
      // The failure is already in the log above; a report that fails too must not stop the job.
      this.logger.error({ err: reportError, job: jobName }, 'Could not report a failed job');
    }
  }
}
