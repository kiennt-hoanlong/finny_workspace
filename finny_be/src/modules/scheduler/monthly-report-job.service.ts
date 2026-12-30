import { EAuditAction, EAuditObjectType, ECompanyRole, EEmployeeStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { displayCompanyName } from '../../common/rules/company-name';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { RESIGNED_PRIOR_LEAVER_WHERE } from '../employees/prior-leaver.rules';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import {
  composeReportLines,
  findInactiveAccounts,
  IReportedLine,
  NOT_REPORTED_ACTIONS,
  reportedMonthOf,
} from './monthly-report.rules';
import { composeAttentionLines, IAttention, readValues } from './report-change.rules';

/** Lines that are about the whole group: they go in the report of every company (QT-46.3 c). */
const GROUP_OBJECTS: readonly string[] = [EAuditObjectType.Role, EAuditObjectType.RolePermission];

/**
 * The monthly exception report (FIN-01 QT-46.2, QT-46.3, QT-46.6, sequence diagram 21), sent by
 * mail to the directors of each company until FIN-21 shows it on screen. Every company gets one for
 * every month, an inactive one included; one without a director goes to the directors of the root
 * company. A report sent is remembered, so a run again sends nothing twice.
 */
@Injectable()
export class MonthlyReportJobService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async run(now: Date = new Date()): Promise<void> {
    const period = reportedMonthOf(now);
    const month = new Date(`${period.month}-01T00:00:00.000Z`);
    const companies = await this.prisma.company.findMany({
      select: { id: true, name: true, shortName: true, parentCompanyId: true },
    });
    const root = companies.find(({ parentCompanyId }) => parentCompanyId === null);
    for (const company of companies) {
      const sent = await this.prisma.monthlyReportRun.count({
        where: { companyId: company.id, month },
      });
      if (sent > 0) {
        continue;
      }
      const isRoot = company.id === root?.id;
      const lines = [
        ...composeReportLines(await this.findLines(company.id, isRoot, period)),
        ...(await this.findInactive(company.id, isRoot, period.to)),
        ...composeAttentionLines(await this.findAttention(company.id, isRoot)),
      ];
      try {
        const noticeIds = await this.prisma.$transaction(async (tx) => {
          await tx.monthlyReportRun.create({ data: { companyId: company.id, month } });
          const recipients = await this.findRecipients(tx, company.id, root?.id ?? null);
          return this.notifications.recordForAll(tx, recipients, {
            kind: ENotificationKind.MonthlyReport,
            payload: {
              companyName: displayCompanyName(company),
              month: period.month,
              lines: lines.length > 0 ? lines : ['Không có việc nào cần báo trong tháng'],
            },
          });
        });
        this.notifications.dispatchAll(noticeIds);
      } catch (error) {
        // Another process sent this report first.
        if (!isUniqueViolation(error)) {
          throw error;
        }
      }
    }
  }

  /** QT-46.3: the lines of the company, of its people's accounts, and of the whole group. */
  private async findLines(
    companyId: string,
    isRoot: boolean,
    { from, to }: { from: Date; to: Date },
  ): Promise<IReportedLine[]> {
    const about: Prisma.AuditLogWhereInput[] = [
      { companyId },
      { relatedCompanyIds: { has: companyId } },
      { companyId: null, objectType: { in: [...GROUP_OBJECTS] } },
      // QT-46.3 b d: an account of nobody holding a role, and a failed job, go to the root company.
      ...(isRoot
        ? [
            { companyId: null, relatedCompanyIds: { isEmpty: true } },
            { action: EAuditAction.JobFailed },
          ]
        : []),
    ];
    const lines = await this.prisma.auditLog.findMany({
      where: {
        occurredAt: { gte: from, lt: to },
        action: { notIn: [...NOT_REPORTED_ACTIONS] },
        OR: about,
      },
      orderBy: { seq: 'asc' },
      select: {
        occurredAt: true,
        action: true,
        objectType: true,
        objectId: true,
        before: true,
        after: true,
        actor: { select: { name: true } },
      },
    });
    const subjectOf = await this.findSubjects(lines);
    return lines.map(({ actor, objectId, ...line }) => ({
      ...line,
      actorName: actor?.name ?? null,
      subject: subjectOf(line.objectType, objectId, line.before, line.after),
    }));
  }

  /**
   * Whom each line is about: a record by its code and name (a deleted one by the values its line
   * kept), a request by its record, an account by its name, a department by its code and name.
   */
  private async findSubjects(
    lines: readonly { objectType: string; objectId: string | null; after: unknown }[],
  ): Promise<(type: string, id: string | null, before: unknown, after: unknown) => string | null> {
    const recordIdOf = (type: string, id: string | null, after: unknown): string | null => {
      if (type === EAuditObjectType.Employee) return id;
      const values = readValues(after);
      return type === EAuditObjectType.PayrollAccountRequest &&
        typeof values.employeeId === 'string'
        ? values.employeeId
        : null;
    };
    const recordIds = lines.flatMap(({ objectType, objectId, after }) => {
      const id = recordIdOf(objectType, objectId, after);
      return id === null ? [] : [id];
    });
    const userIds = lines.flatMap(({ objectType, objectId }) =>
      objectType === EAuditObjectType.User && objectId !== null ? [objectId] : [],
    );
    const departmentIds = lines.flatMap(({ objectType, objectId }) =>
      objectType === EAuditObjectType.Department && objectId !== null ? [objectId] : [],
    );
    const [records, users, departments] = await Promise.all([
      this.prisma.employee.findMany({
        where: { id: { in: [...new Set(recordIds)] } },
        select: { id: true, code: true, fullName: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: [...new Set(userIds)] } },
        select: { id: true, name: true },
      }),
      this.prisma.department.findMany({
        where: { id: { in: [...new Set(departmentIds)] } },
        select: { id: true, code: true, name: true },
      }),
    ]);
    const departmentNames = new Map(
      departments.map(({ id, code, name }) => [id, `${code} ${name}`]),
    );
    const recordNames = new Map(
      records.map(({ id, code, fullName }) => [id, `${code} ${fullName}`]),
    );
    const userNames = new Map(users.map(({ id, name }) => [id, name]));
    return (type, id, before, after) => {
      if (type === EAuditObjectType.User) return (id && userNames.get(id)) ?? null;
      // Bảng 3.3b "Phòng ban": which department a head, a name or the HR mark changed on.
      if (type === EAuditObjectType.Department) return (id && departmentNames.get(id)) ?? null;
      const recordId = recordIdOf(type, id, after);
      if (recordId === null) return null;
      const kept = readValues(before);
      const deleted =
        typeof kept.code === 'string' && typeof kept.fullName === 'string'
          ? `${kept.code} ${kept.fullName}`
          : null;
      return recordNames.get(recordId) ?? deleted;
    };
  }

  /** Bảng 3.3b "Dòng cần chú ý" of this module (QT-43.4, QT-02, QT-21), as they stand at the run. */
  private async findAttention(companyId: string, isRoot: boolean): Promise<IAttention> {
    const holdsRoleHere: Prisma.UserWhereInput = { companyRoles: { some: { companyId } } };
    const resigned: Prisma.UserWhereInput = {
      employees: { some: {}, none: { status: EEmployeeStatus.Active } },
    };
    const [resignedStillOpen, roleWithoutRecord, missingCitizenId] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          ...resigned,
          // QT-46.3 b: no role anywhere, an open account goes to the root company.
          OR: [
            holdsRoleHere,
            ...(isRoot ? [{ companyRoles: { none: {} }, status: UserStatus.ACTIVE }] : []),
          ],
        },
        orderBy: { name: 'asc' },
        select: { name: true },
      }),
      this.prisma.user.findMany({
        where: { ...holdsRoleHere, employees: { none: {} } },
        orderBy: { name: 'asc' },
        select: { name: true },
      }),
      this.prisma.employee.findMany({
        where: {
          companyId,
          citizenIdHash: null,
          personalDataErasedAt: null,
          NOT: RESIGNED_PRIOR_LEAVER_WHERE,
        },
        orderBy: { code: 'asc' },
        select: { code: true, fullName: true },
      }),
    ]);
    return {
      resignedStillOpen: resignedStillOpen.map(({ name }) => name),
      roleWithoutRecord: roleWithoutRecord.map(({ name }) => name),
      missingCitizenId: missingCitizenId.map(({ code, fullName }) => `${code} ${fullName}`),
    };
  }

  /** QT-46.6 c: an open account goes in the report of every company where it holds a role. */
  private async findInactive(companyId: string, isRoot: boolean, at: Date): Promise<string[]> {
    const accounts = await this.prisma.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        OR: [
          { companyRoles: { some: { companyId } } },
          ...(isRoot ? [{ companyRoles: { none: {} } }] : []),
        ],
      },
      orderBy: { name: 'asc' },
      select: { name: true, lastLoginAt: true, createdAt: true },
    });
    return findInactiveAccounts(accounts, at);
  }

  /** QT-46.3 e: the active directors of the company; without one, those of the root company. */
  private async findRecipients(
    tx: Prisma.TransactionClient,
    companyId: string,
    rootId: string | null,
  ): Promise<string[]> {
    const directorsOf = async (id: string): Promise<string[]> =>
      (
        await tx.userCompanyRole.findMany({
          where: { companyId: id, role: ECompanyRole.Ceo, user: ACTIVE_USER_WHERE },
          select: { userId: true },
        })
      ).map(({ userId }) => userId);
    const own = await directorsOf(companyId);
    return own.length > 0 || rootId === null ? own : directorsOf(rootId);
  }
}
