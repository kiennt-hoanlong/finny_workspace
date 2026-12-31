import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ENoticeResendResult,
  ENoticeStatus,
  INoticeResendBatch,
  INoticeResendOutcome,
} from '@finny/shared';
import { HttpStatus, Injectable, Logger, NotFoundException, OnModuleDestroy } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { NoticeQueueService } from '../notifications/queue/notice-queue.service';
import { NoticeSenderService, TManualSend } from '../notifications/queue/notice-sender.service';
import { NoticeSettings } from '../notifications/queue/notice-settings';
import { NoticeAccessService } from './notice-access.service';

type TCounter = 'sent' | 'failed' | 'waiting' | 'stopped' | 'locked' | 'skipped';

/** Which count of the closing sentence a send adds to (UC-02 A2). */
const COUNTER: Readonly<Record<TManualSend['result'], TCounter>> = {
  sent: 'sent',
  failed: 'failed',
  waiting: 'waiting',
  stopped: 'stopped',
  locked: 'locked',
  busy: 'skipped',
};

const RESULT: Readonly<Record<Exclude<TManualSend['result'], 'busy'>, ENoticeResendResult>> = {
  sent: ENoticeResendResult.Sent,
  failed: ENoticeResendResult.Failed,
  waiting: ENoticeResendResult.Waiting,
  stopped: ENoticeResendResult.Stopped,
  locked: ENoticeResendResult.RecipientLocked,
};

const BATCH_SELECT = {
  id: true,
  noticeIds: true,
  sent: true,
  failed: true,
  waiting: true,
  stopped: true,
  locked: true,
  skipped: true,
  finishedAt: true,
} as const satisfies Prisma.NoticeResendBatchSelect;

const toBatch = ({
  noticeIds,
  finishedAt,
  ...batch
}: Prisma.NoticeResendBatchGetPayload<{ select: typeof BATCH_SELECT }>): INoticeResendBatch => ({
  ...batch,
  total: noticeIds.length,
  isFinished: finishedAt !== null,
});

/**
 * "Gửi lại" on failed notices (FIN-04 UC-02, steps 4 to 6, and A2). A notice is sent by one
 * sender at a time: whoever presses second is told someone else did. A press that fails again is
 * not retried and tells no administrator.
 */
@Injectable()
export class NoticeResendService implements OnModuleDestroy {
  private readonly logger = new Logger(NoticeResendService.name);

  private readonly running = new Set<Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: NoticeAccessService,
    private readonly sender: NoticeSenderService,
    private readonly queue: NoticeQueueService,
    private readonly settings: NoticeSettings,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Lets the rows being sent finish: a send is not cut short. */
  async onModuleDestroy(): Promise<void> {
    await Promise.all(this.running);
  }

  async resendOne(
    userId: string,
    noticeId: string,
    audit: IAuditContext,
    path: string,
  ): Promise<INoticeResendOutcome> {
    const [notice] = await this.findResendable(userId, [noticeId], audit, path);
    if (!notice) {
      throw new NotFoundException('Notice not found');
    }
    const sent = await this.send(notice, audit);
    if (sent.result === 'busy') {
      throw new AppException(
        HttpStatus.CONFLICT,
        EApiErrorCode.NoticeAlreadyHandled,
        'The notice is being sent, or is no longer failed',
      );
    }
    return {
      result: RESULT[sent.result],
      reason: sent.result === 'failed' ? sent.reason : null,
      isPaused: sent.result === 'waiting' && sent.isPaused,
    };
  }

  /**
   * Starts sending the ticked rows one after the other, and answers at once: the screen reads
   * the counts as they grow. A row that is no longer failed, or that someone else is sending,
   * counts as skipped.
   */
  async startBatch(
    userId: string,
    noticeIds: string[],
    audit: IAuditContext,
    path: string,
  ): Promise<INoticeResendBatch> {
    if (noticeIds.length > this.settings.resendBatchSize) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        EApiErrorCode.NoticeResendTooMany,
        `At most ${this.settings.resendBatchSize} notices are sent again at once`,
      );
    }
    const notices = await this.findResendable(userId, noticeIds, audit, path);
    if (notices.length !== noticeIds.length) {
      throw new NotFoundException('Notice not found');
    }
    const batch = await this.prisma.noticeResendBatch.create({
      data: { startedById: userId, noticeIds },
      select: BATCH_SELECT,
    });
    const run = this.runBatch(batch.id, notices, audit).finally(() => {
      this.running.delete(run);
    });
    this.running.add(run);
    return toBatch(batch);
  }

  /** Only whoever started the batch reads it. */
  async findBatch(userId: string, batchId: string): Promise<INoticeResendBatch> {
    const batch = await this.prisma.noticeResendBatch.findFirst({
      where: { id: batchId, startedById: userId },
      select: BATCH_SELECT,
    });
    if (!batch) {
      throw new NotFoundException('Batch not found');
    }
    return toBatch(batch);
  }

  /**
   * The notices among `noticeIds` the caller sees, in the order asked. Refuses (E4) when one of
   * them is at a company where the caller may not send again.
   */
  private async findResendable(
    userId: string,
    noticeIds: string[],
    audit: IAuditContext,
    path: string,
  ): Promise<{ id: string; companyId: string | null }[]> {
    const reach = await this.access.findReach(userId, audit, path);
    const notices = await this.prisma.notice.findMany({
      where: { AND: [reach.where, { id: { in: noticeIds } }] },
      select: { id: true, companyId: true },
    });
    if (notices.some(({ companyId }) => !this.access.canResend(reach, companyId))) {
      return this.access.refuseResend(audit, path);
    }
    return noticeIds.flatMap((id) => notices.filter((notice) => notice.id === id));
  }

  private async runBatch(
    batchId: string,
    notices: { id: string; companyId: string | null }[],
    audit: IAuditContext,
  ): Promise<void> {
    for (const notice of notices) {
      let counter: TCounter = 'failed';
      try {
        counter = COUNTER[(await this.send(notice, audit)).result];
      } catch (error) {
        this.logger.error({ err: error, noticeId: notice.id }, 'A notice could not be sent again');
      }
      await this.prisma.noticeResendBatch.update({
        where: { id: batchId },
        data: { [counter]: { increment: 1 } },
      });
    }
    await this.prisma.noticeResendBatch.update({
      where: { id: batchId },
      data: { finishedAt: new Date() },
    });
  }

  /** One send, logged when it was made: what a person did to a notice is in the access log. */
  private async send(
    { id, companyId }: { id: string; companyId: string | null },
    audit: IAuditContext,
  ): Promise<TManualSend> {
    const sent = await this.sender.sendByHand(id, new Date());
    if (sent.result === 'busy') {
      return sent;
    }
    if (sent.result === 'waiting') {
      this.queue.nudge();
    }
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, {
        action: EAuditAction.Update,
        module: EAuditModule.Fin04,
        objectType: EAuditObjectType.Notice,
        objectId: id,
        companyId,
        before: { status: ENoticeStatus.Failed },
        after: { resend: RESULT[sent.result] },
      }),
    );
    return sent;
  }
}
