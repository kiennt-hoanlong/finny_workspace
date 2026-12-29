import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECompanyRole,
  ENoticeGroup,
  ENoticeStatus,
  NOTICE_EVENT_KEY_MAX_LENGTH,
} from '@finny/shared';
import { Injectable, Logger } from '@nestjs/common';
import { CompanyRole, Prisma } from '@prisma/client';
import { composeSystemAuditContext } from '../../../common/decorators/audit-context.decorator';
import { PrismaService } from '../../../database/prisma.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { ACTIVE_USER_WHERE } from '../../users/active-user';
import { messageOf } from '../channels/notice-channel';
import {
  ENoticeFailedAdvice,
  ENotificationKind,
  INoticeFailedNotice,
  TNoticeFailedAdvice,
} from '../notification-kinds';
import {
  chooseAlertRecipients,
  chooseStandIns,
  IAlertRecipients,
  ICompanyDirectors,
} from './notice-recipients.rules';
import { NoticeRecorderService } from './notice-recorder.service';

/** How a notice to an administrator names them, whatever the role is called on screen. */
const ADMINISTRATOR_LABEL = 'quản trị viên';

/**
 * Kinds whose title and text an administrator must not learn (FIN-13: a balance reconciliation
 * with differences). The notice about a failed one says "Một thông báo". A module adds its kind
 * here when it moves that notice to Lark.
 */
const KINDS_HIDDEN_FROM_ADMINISTRATORS: ReadonlySet<string> = new Set();

const FAILED_NOTICE_SELECT = {
  id: true,
  kind: true,
  group: true,
  status: true,
  title: true,
  eventKey: true,
  reason: true,
  recipientUserId: true,
  recipientName: true,
  sentByRole: true,
  companyId: true,
  company: { select: { code: true, name: true } },
  sourceNoticeId: true,
  createdAt: true,
} as const satisfies Prisma.NoticeSelect;

type TFailedNotice = Prisma.NoticeGetPayload<{ select: typeof FAILED_NOTICE_SELECT }>;

const adviceOf = ({
  isStandInForRecipient,
  hasNoCompanyAdministrator,
}: IAlertRecipients): TNoticeFailedAdvice => {
  if (isStandInForRecipient) {
    return ENoticeFailedAdvice.TellRecipient;
  }
  return hasNoCompanyAdministrator
    ? ENoticeFailedAdvice.AppointAdministrator
    : ENoticeFailedAdvice.Resend;
};

/**
 * What a notice that will not arrive sets off: an administrator is told (FIN-04 A7), and an
 * event left without anyone to tell gets a recipient in their place ("Người nhận thay"). Neither
 * throws: the queue goes on whatever happens here.
 */
@Injectable()
export class NoticeFollowUpsService {
  private readonly logger = new Logger(NoticeFollowUpsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly recorder: NoticeRecorderService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * "Báo quản trị viên khi tin lỗi hẳn": one notice for each administrator, once for a failed
   * notice, and a line in the access log so the monthly report lists it. A notice that itself
   * reports a failure sets off nothing more.
   */
  async tellAdministrators(noticeId: string, now: Date): Promise<void> {
    try {
      await this.prisma.$transaction((tx) => this.tell(tx, noticeId, now));
    } catch (error) {
      this.logger.error(`No administrator was told of notice ${noticeId}: ${messageOf(error)}`);
    }
  }

  /**
   * "Người nhận thay", for control notices and notices sent to a role: when the recipient was
   * locked or resigned before the notice was sent, and nobody else active has a notice of the
   * same event, someone is chosen as when the notice was written. The unique index of `notices`
   * keeps it to one notice a person for an event, however often this runs.
   */
  async replaceRecipients(noticeIds: string[], now: Date): Promise<void> {
    for (const noticeId of noticeIds) {
      try {
        await this.prisma.$transaction((tx) => this.replace(tx, noticeId, now));
      } catch (error) {
        this.logger.error(`Notice ${noticeId} got no stand-in: ${messageOf(error)}`);
      }
    }
  }

  private async tell(tx: Prisma.TransactionClient, noticeId: string, now: Date): Promise<void> {
    const notice = await tx.notice.findFirst({
      where: {
        id: noticeId,
        status: ENoticeStatus.Failed,
        sourceNoticeId: null,
        // "Người nhận không còn đang hoạt động thì không báo quản trị viên."
        recipient: ACTIVE_USER_WHERE,
      },
      select: FAILED_NOTICE_SELECT,
    });
    if (!notice) {
      return;
    }
    const rootCompanyId = await this.findRootCompanyId(tx);
    const chosen = chooseAlertRecipients({
      companyId: notice.companyId,
      recipientId: notice.recipientUserId,
      companyAdministratorIds: notice.companyId
        ? await this.findHolders(tx, notice.companyId, CompanyRole.COMPANY_ADMIN)
        : [],
      rootAdministratorIds: await this.findHolders(tx, rootCompanyId, CompanyRole.COMPANY_ADMIN),
      rootCompanyId,
      companies: await this.findDirectors(tx),
    });
    const payload: INoticeFailedNotice = {
      title: KINDS_HIDDEN_FROM_ADMINISTRATORS.has(notice.kind) ? null : notice.title,
      recipientLabel: await this.findRecipientLabel(tx, notice),
      companyName: notice.company?.name ?? null,
      at: notice.createdAt.toISOString(),
      reason: notice.reason ?? '',
      advice: adviceOf(chosen),
    };
    // "Mã sự kiện của thông báo gốc, kèm mã người nhận gốc và pháp nhân".
    const key = [notice.eventKey, notice.recipientUserId, notice.company?.code ?? '']
      .join('-')
      .slice(0, NOTICE_EVENT_KEY_MAX_LENGTH);
    for (const recipientUserId of chosen.recipientIds) {
      await this.recorder.record(
        tx,
        {
          kind: ENotificationKind.NoticeFailed,
          group: ENoticeGroup.Task,
          recipientUserId,
          payload,
          event: {
            key,
            sentByRole: chosen.areAdministrators ? ECompanyRole.CompanyAdmin : ECompanyRole.Ceo,
            sourceNoticeId: notice.id,
          },
        },
        now,
      );
    }
    // Last: the line holds the head row of the access log until the transaction ends.
    await this.auditLog.record(tx, composeSystemAuditContext(EAuditSource.Schedule), {
      action: EAuditAction.NoticeFailed,
      module: EAuditModule.Fin04,
      objectType: EAuditObjectType.Notice,
      objectId: notice.id,
      companyId: notice.companyId ?? rootCompanyId,
      after: {
        title: payload.title,
        recipient: payload.recipientLabel,
        reason: notice.reason,
        toldCount: chosen.recipientIds.length,
      },
    });
  }

  private async replace(tx: Prisma.TransactionClient, noticeId: string, now: Date): Promise<void> {
    const notice = await tx.notice.findUnique({ where: { id: noticeId } });
    if (!notice || (notice.group !== ENoticeGroup.Control && notice.sentByRole === null)) {
      return;
    }
    const othersTold = await tx.notice.count({
      where: {
        eventKey: notice.eventKey,
        companyKey: notice.companyKey,
        group: notice.group,
        channel: notice.channel,
        id: { not: notice.id },
        status: { not: ENoticeStatus.Stopped },
        recipient: ACTIVE_USER_WHERE,
      },
    });
    if (othersTold > 0) {
      return;
    }
    const rootCompanyId = await this.findRootCompanyId(tx);
    const companyId = notice.companyId ?? rootCompanyId;
    const role = notice.sentByRole as CompanyRole | null;
    const holders =
      role === null || role === CompanyRole.CEO
        ? []
        : (await this.findHolders(tx, companyId, role)).filter(
            (id) => id !== notice.recipientUserId,
          );
    const standIns =
      holders.length > 0
        ? holders
        : chooseStandIns({
            companyId: notice.companyId,
            rootCompanyId,
            companies: await this.findDirectors(tx),
            excludedIds: [notice.recipientUserId],
          });
    for (const recipientUserId of standIns) {
      await this.recorder.recordCopy(tx, notice, recipientUserId, now);
    }
  }

  /** The role by its name of today; a notice to a named person names them. */
  private async findRecipientLabel(
    tx: Prisma.TransactionClient,
    { sentByRole, recipientName }: TFailedNotice,
  ): Promise<string> {
    if (sentByRole === null) {
      return recipientName;
    }
    if (sentByRole === ECompanyRole.CompanyAdmin) {
      return ADMINISTRATOR_LABEL;
    }
    const role = await tx.companyRoleDefinition.findUnique({
      where: { code: sentByRole as CompanyRole },
      select: { displayName: true },
    });
    return role?.displayName ?? recipientName;
  }

  private async findHolders(
    tx: Prisma.TransactionClient,
    companyId: string,
    role: CompanyRole,
  ): Promise<string[]> {
    const holders = await tx.userCompanyRole.findMany({
      where: { companyId, role, user: ACTIVE_USER_WHERE },
      orderBy: { userId: 'asc' },
      select: { userId: true },
    });
    return holders.map(({ userId }) => userId);
  }

  private async findDirectors(tx: Prisma.TransactionClient): Promise<ICompanyDirectors[]> {
    const companies = await tx.company.findMany({
      select: {
        id: true,
        code: true,
        userRoles: {
          where: { role: CompanyRole.CEO, user: ACTIVE_USER_WHERE },
          orderBy: { userId: 'asc' },
          select: { userId: true },
        },
      },
    });
    return companies.map(({ id, code, userRoles }) => ({
      companyId: id,
      companyCode: code,
      directorIds: userRoles.map(({ userId }) => userId),
    }));
  }

  private async findRootCompanyId(tx: Prisma.TransactionClient): Promise<string> {
    const root = await tx.company.findFirstOrThrow({
      where: { parentCompanyId: null },
      select: { id: true },
    });
    return root.id;
  }
}
