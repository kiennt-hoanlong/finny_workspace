import {
  ENoticeGroup,
  ENoticeReason,
  ENoticeSort,
  ENoticeStatus,
  ESortOrder,
  INoticeDetail,
  INoticeFilters,
  INoticeListItem,
  INoticeListQuery,
  NOTICE_SHARED_COMPANY,
} from '@finny/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CompanyRole, Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { vietnamDayStart } from '../../common/jobs/daily-time';
import { addDays } from '../../common/rules/calendar';
import { PrismaService } from '../../database/prisma.service';
import { compareCompanyCodes } from '../notifications/queue/notice-recipients.rules';
import { INoticeReach, NoticeAccessService } from './notice-access.service';
import { NoticeWarningsService } from './notice-warnings.service';

const LIST_SELECT = {
  id: true,
  createdAt: true,
  recipientUserId: true,
  recipientName: true,
  sentByRole: true,
  companyId: true,
  company: { select: { name: true } },
  group: true,
  title: true,
  status: true,
  reason: true,
  sentAt: true,
  readAt: true,
  claimedUntil: true,
} as const satisfies Prisma.NoticeSelect;

const DETAIL_SELECT = {
  ...LIST_SELECT,
  eventKey: true,
  body: true,
  recordLabel: true,
  autoRetries: true,
  firstSilentAt: true,
  providerMessageId: true,
  larkAccount: true,
} as const satisfies Prisma.NoticeSelect;

type TListRow = Prisma.NoticeGetPayload<{ select: typeof LIST_SELECT }>;
type TOrder = Prisma.NoticeOrderByWithRelationInput;

/** The newest first, and the id so that two notices of one moment keep their places. */
const NEWEST_FIRST: TOrder[] = [{ createdAt: 'desc' }, { id: 'asc' }];

const ORDER_BY: Readonly<Record<ENoticeSort, (order: ESortOrder) => TOrder[]>> = {
  [ENoticeSort.CreatedAt]: (order) => [{ createdAt: order }],
  [ENoticeSort.Recipient]: (order) => [{ recipientName: order }],
  [ENoticeSort.Company]: (order) => [{ company: { code: order } }],
  // "Sắp theo nhóm trước, rồi tới tiêu đề". The codes sort as the Vietnamese names do.
  [ENoticeSort.Group]: (order) => [{ group: order }, { title: order }],
  [ENoticeSort.Status]: (order) => [{ status: order }],
  [ENoticeSort.Reason]: (order) => [{ reason: { sort: order, nulls: 'last' } }],
  [ENoticeSort.SentAt]: (order) => [{ sentAt: { sort: order, nulls: 'last' } }],
  [ENoticeSort.ReadAt]: (order) => [{ readAt: { sort: order, nulls: 'last' } }],
};

const iso = (moment: Date | null): string | null => moment?.toISOString() ?? null;

/**
 * "Thông báo đã gửi" (FIN-04 UC-02): what Finny sent, to whom, and whether it arrived. Read only:
 * nothing here edits or deletes a notice.
 */
@Injectable()
export class SentNoticesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: NoticeAccessService,
    private readonly warnings: NoticeWarningsService,
  ) {}

  async findPage(
    userId: string,
    query: Required<Pick<INoticeListQuery, 'page' | 'limit'>> & INoticeListQuery,
    audit: IAuditContext,
    path: string,
  ): Promise<PaginatedResult<INoticeListItem>> {
    const reach = await this.access.findReach(userId, audit, path);
    const where: Prisma.NoticeWhereInput = { AND: [reach.where, this.filterOf(query)] };
    const order = query.order ?? ESortOrder.Desc;
    const [rows, total] = await Promise.all([
      this.prisma.notice.findMany({
        where,
        orderBy: [...ORDER_BY[query.sort ?? ENoticeSort.CreatedAt](order), ...NEWEST_FIRST],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: LIST_SELECT,
      }),
      this.prisma.notice.count({ where }),
    ]);
    const lostRoles = await this.findLostRoles(rows);
    return new PaginatedResult(
      rows.map((row) => this.toListItem(row, reach, lostRoles)),
      total,
      query,
    );
  }

  async findOne(
    userId: string,
    id: string,
    audit: IAuditContext,
    path: string,
  ): Promise<INoticeDetail> {
    const reach = await this.access.findReach(userId, audit, path);
    const row = await this.prisma.notice.findFirst({
      where: { AND: [reach.where, { id }] },
      select: DETAIL_SELECT,
    });
    if (!row) {
      throw new NotFoundException('Notice not found');
    }
    const roleNames = await this.findRoleNames();
    return {
      ...this.toListItem(row, reach, await this.findLostRoles([row])),
      sentByRoleName: row.sentByRole === null ? null : (roleNames.get(row.sentByRole) ?? null),
      eventKey: row.eventKey,
      body: row.body,
      recordLabel: row.recordLabel,
      autoRetries: row.autoRetries,
      firstSilentAt: iso(row.firstSilentAt),
      providerMessageId: row.providerMessageId,
      larkAccount: row.larkAccount,
    };
  }

  /**
   * What the filters offer: everyone who ever received a notice the viewer sees, by name, and
   * the companies the viewer sees, by code. With them, the warning shown above the list.
   */
  async findFilters(userId: string, audit: IAuditContext, path: string): Promise<INoticeFilters> {
    const reach = await this.access.findReach(userId, audit, path);
    const [recipients, companies, warning] = await Promise.all([
      this.prisma.user.findMany({
        where: { notices: { some: reach.where } },
        select: { id: true, name: true },
      }),
      this.prisma.company.findMany({
        where: { id: { in: [...reach.viewableIds] } },
        select: { id: true, code: true, name: true },
      }),
      this.warnings.findFailedAlerts(reach),
    ]);
    return {
      // Here and not in the query: the database compares names by bytes, not as Vietnamese does.
      recipients: recipients.sort(
        (left, right) =>
          left.name.localeCompare(right.name, 'vi') || left.id.localeCompare(right.id),
      ),
      companies: companies.sort((left, right) => compareCompanyCodes(left.code, right.code)),
      canResend: reach.resendableIds.size > 0,
      warning,
    };
  }

  private filterOf(query: INoticeListQuery): Prisma.NoticeWhereInput {
    if (query.from && query.to && query.from > query.to) {
      throw new BadRequestException('The first day must not be after the last');
    }
    const text = query.q?.trim();
    const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });
    return {
      ...(text
        ? {
            OR: [
              { title: contains(text) },
              { body: contains(text) },
              { recordLabel: contains(text) },
            ],
          }
        : {}),
      ...(query.recipientId ? { recipientUserId: query.recipientId } : {}),
      ...(query.companyId
        ? { companyId: query.companyId === NOTICE_SHARED_COMPANY ? null : query.companyId }
        : {}),
      ...(query.group ? { group: query.group } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.reason ? { reason: query.reason } : {}),
      ...(query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: vietnamDayStart(query.from) } : {}),
              ...(query.to ? { lt: vietnamDayStart(addDays(query.to, 1)) } : {}),
            },
          }
        : {}),
    };
  }

  private toListItem(
    row: TListRow,
    reach: INoticeReach,
    lostRoles: ReadonlyMap<string, string>,
  ): INoticeListItem {
    const status = row.status as ENoticeStatus;
    return {
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      recipientName: row.recipientName,
      companyName: row.company?.name ?? null,
      group: row.group as ENoticeGroup,
      title: row.title,
      status,
      reason: row.reason as ENoticeReason | null,
      sentAt: iso(row.sentAt),
      readAt: iso(row.readAt),
      canResend: status === ENoticeStatus.Failed && this.access.canResend(reach, row.companyId),
      isBeingSent: row.claimedUntil !== null && row.claimedUntil > new Date(),
      lostRoleName: lostRoles.get(row.id) ?? null,
    };
  }

  /**
   * UC-02 A9, for the failed notices sent to a role: the name of the role when the recipient no
   * longer holds it at the company of the notice, or at any company for a notice of none.
   */
  private async findLostRoles(rows: readonly TListRow[]): Promise<Map<string, string>> {
    const sentToRole = rows.filter(
      (row) => row.status === ENoticeStatus.Failed && row.sentByRole !== null,
    );
    if (sentToRole.length === 0) {
      return new Map();
    }
    const [held, roleNames] = await Promise.all([
      this.prisma.userCompanyRole.findMany({
        where: { userId: { in: sentToRole.map((row) => row.recipientUserId) } },
        select: { userId: true, companyId: true, role: true },
      }),
      this.findRoleNames(),
    ]);
    const holds = (row: TListRow): boolean =>
      held.some(
        (role) =>
          role.userId === row.recipientUserId &&
          role.role === (row.sentByRole as CompanyRole) &&
          (row.companyId === null || role.companyId === row.companyId),
      );
    return new Map(
      sentToRole
        .filter((row) => !holds(row))
        .map((row) => [row.id, roleNames.get(row.sentByRole ?? '') ?? '']),
    );
  }

  private async findRoleNames(): Promise<Map<string, string>> {
    const roles = await this.prisma.companyRoleDefinition.findMany({
      select: { code: true, displayName: true },
    });
    return new Map(roles.map(({ code, displayName }) => [code, displayName]));
  }
}
