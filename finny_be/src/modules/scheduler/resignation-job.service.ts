import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECompanyRole,
  ECompanyStatus,
  EEmployeeStatus,
  isImmediateNoticeRole,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, SessionEndReason, UserStatus } from '@prisma/client';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CustodianNoticesService } from '../custodians/custodian-notices.service';
import { composeClearedMark } from '../employees/prior-leaver.rules';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { SessionsService } from '../sessions/sessions.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { decidePersonOutcome, IHeldRole, IPersonOutcome } from './resignation-job.rules';

const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);
const dayOf = (date: Date | null): string | null => date?.toISOString().slice(0, 10) ?? null;

const employeeEntry = (
  id: string,
  companyId: string,
  before: Record<string, string | null>,
  after: Record<string, string | null>,
) => ({
  action: EAuditAction.Update,
  objectType: EAuditObjectType.Employee,
  module: EAuditModule.Fin01Hr,
  objectId: id,
  companyId,
  before,
  after,
});

/**
 * Marks the records settled (QT-43.6 c). In SQL, so `updatedAt` stays: the mark is not on any page,
 * and a form opened before it is not out of date.
 */
const markSettled = async (tx: Prisma.TransactionClient, ids: readonly string[]): Promise<void> => {
  await tx.$executeRaw`
    UPDATE "employees" SET "resignationProcessedAt" = ${new Date()}::timestamptz AT TIME ZONE 'UTC'
    WHERE "id" = ANY(${ids}) AND "status" = 'RESIGNED' AND "resignationProcessedAt" IS NULL`;
};

/**
 * The 00:00 job (FIN-01 QT-43.6, sequence diagram 10, system-jobs): records due back to work
 * first, then records past their last working day turn resigned, then each person those records
 * belong to is settled. Each record and each person is one transaction: a failure leaves that part
 * as it was and the next run does it again. What is due is read from the records themselves, so a
 * run that comes late, or twice, does each thing exactly once.
 */
@Injectable()
export class ResignationJobService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly custodians: CustodianNoticesService,
  ) {}

  async run(now: Date = new Date()): Promise<void> {
    const today = calendarDateOf(now);
    const audit = composeSystemAuditContext(EAuditSource.Schedule);
    const failures: unknown[] = [];
    const attempt = async (work: () => Promise<void>): Promise<void> => {
      try {
        await work();
      } catch (error) {
        failures.push(error);
      }
    };
    for (const id of await this.findDueBack(today)) {
      await attempt(() => this.bringBack(id, today, audit));
    }
    for (const id of await this.findDueToResign(today)) {
      await attempt(() => this.resign(id, today, audit));
    }
    for (const userId of await this.findPeopleToSettle()) {
      await attempt(() => this.settle(userId, audit));
    }
    await this.markUnlinkedRecordsSettled();
    if (failures.length > 0) {
      throw new AggregateError(failures, `${failures.length} part(s) of the 00:00 job failed`);
    }
  }

  /** Stage one (QT-23.4 d): records whose return date has come. */
  private async findDueBack(today: string): Promise<string[]> {
    const due = await this.prisma.employee.findMany({
      where: { status: EEmployeeStatus.Resigned, rehireDate: { lte: day(today) } },
      select: { id: true },
    });
    return due.map(({ id }) => id);
  }

  private async bringBack(id: string, today: string, audit: IAuditContext): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      const record = await tx.employee.findUniqueOrThrow({
        where: { id },
        select: {
          companyId: true,
          status: true,
          rehireDate: true,
          resignationDate: true,
          hireDate: true,
          isPriorLeaver: true,
        },
      });
      const rehire = dayOf(record.rehireDate);
      if (record.status !== EEmployeeStatus.Resigned || rehire === null || rehire > today) {
        return;
      }
      await tx.employee.update({
        where: { id },
        data: {
          status: EEmployeeStatus.Active,
          hireDate: record.rehireDate,
          resignationDate: null,
          rehireDate: null,
          resignationProcessedAt: null,
          isPriorLeaver: false,
        },
      });
      const clearedMark = composeClearedMark(record.isPriorLeaver);
      await this.auditLog.record(
        tx,
        audit,
        employeeEntry(
          id,
          record.companyId,
          {
            status: record.status,
            hireDate: dayOf(record.hireDate),
            resignationDate: dayOf(record.resignationDate),
            rehireDate: rehire,
            ...clearedMark.before,
          },
          {
            status: EEmployeeStatus.Active,
            hireDate: rehire,
            resignationDate: null,
            rehireDate: null,
            ...clearedMark.after,
          },
        ),
      );
    });
  }

  /** Stage two (QT-43.1): working records whose last working day is before today. */
  private async findDueToResign(today: string): Promise<string[]> {
    const due = await this.prisma.employee.findMany({
      where: { status: EEmployeeStatus.Active, resignationDate: { lt: day(today) } },
      select: { id: true },
    });
    return due.map(({ id }) => id);
  }

  private async resign(id: string, today: string, audit: IAuditContext): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      const { count } = await tx.employee.updateMany({
        where: { id, status: EEmployeeStatus.Active, resignationDate: { lt: day(today) } },
        data: { status: EEmployeeStatus.Resigned, resignationProcessedAt: null },
      });
      if (count === 0) {
        return;
      }
      const record = await tx.employee.findUniqueOrThrow({
        where: { id },
        select: { companyId: true },
      });
      await this.auditLog.record(
        tx,
        audit,
        employeeEntry(
          id,
          record.companyId,
          { status: EEmployeeStatus.Active },
          { status: EEmployeeStatus.Resigned },
        ),
      );
    });
  }

  /** Stage three: the people with a record that turned resigned and is not settled yet. */
  private async findPeopleToSettle(): Promise<string[]> {
    const records = await this.prisma.employee.findMany({
      where: {
        status: EEmployeeStatus.Resigned,
        resignationProcessedAt: null,
        userId: { not: null },
      },
      distinct: ['userId'],
      select: { userId: true },
    });
    return records.flatMap(({ userId }) => (userId ? [userId] : []));
  }

  /** A record linked to no account has nobody to settle: it is only marked done. */
  private async markUnlinkedRecordsSettled(): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const records = await tx.employee.findMany({
        where: { status: EEmployeeStatus.Resigned, resignationProcessedAt: null, userId: null },
        select: { id: true },
      });
      await markSettled(
        tx,
        records.map(({ id }) => id),
      );
    });
  }

  /** QT-43.2 to QT-43.2c for one person, then the records are marked settled (QT-43.6 c). */
  private async settle(userId: string, audit: IAuditContext): Promise<void> {
    const noticeIds = await this.prisma.serializable(async (tx) => {
      // The account, its records, then the audit log: the order a new name of the account takes them
      // in (`renameLinkedEmployees`). The log first would be a deadlock.
      await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
      await tx.$queryRaw`
        SELECT "id" FROM "employees" WHERE "userId" = ${userId} ORDER BY "id" FOR NO KEY UPDATE`;
      const [records, user, roles, companies] = await Promise.all([
        tx.employee.findMany({
          where: { userId },
          select: {
            id: true,
            companyId: true,
            status: true,
            resignationDate: true,
            resignationProcessedAt: true,
          },
        }),
        tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { name: true, status: true },
        }),
        tx.userCompanyRole.findMany({ where: { userId }, select: { companyId: true, role: true } }),
        tx.company.findMany({
          select: { id: true, name: true, shortName: true, status: true, chiefAccountantId: true },
        }),
      ]);
      const settling = records.filter(
        (record) =>
          record.status === EEmployeeStatus.Resigned && record.resignationProcessedAt === null,
      );
      if (settling.length === 0) {
        return [];
      }
      const otherHolders = await this.countOtherHolders(tx, userId, roles);
      const outcome = decidePersonOutcome({
        userId,
        hasWorkingRecord: records.some(({ status }) => status === EEmployeeStatus.Active),
        isLocked: user.status !== UserStatus.ACTIVE,
        resignedCompanyIds: [...new Set(settling.map(({ companyId }) => companyId))],
        roles,
        otherActiveHolders: (companyId, role) => otherHolders.get(`${companyId}:${role}`) ?? 0,
        chiefAccountantOf: (companyId) =>
          companies.find(({ id }) => id === companyId)?.chiefAccountantId ?? null,
        activeCompanyIds: companies
          .filter(({ status }) => status === ECompanyStatus.Active)
          .map(({ id }) => id),
      });
      const nameOf = (companyId: string): string => {
        const company = companies.find(({ id }) => id === companyId);
        return company ? displayCompanyName(company) : companyId;
      };
      const lastDay = settling
        .map(({ resignationDate }) => dayOf(resignationDate) ?? '')
        .sort()
        .at(-1);
      const noticeIds = [
        ...(outcome.lock ? await this.lock(tx, userId, lastDay ?? null, roles, audit) : []),
        ...(await this.removeRoles(tx, userId, user.name, outcome.rolesToRemove, nameOf, audit)),
        ...(await this.reportLostHolders(tx, userId, user.name, outcome, nameOf)),
        // FIN-01 QT-37.3 d, QT-43.3 c: the cash sources the person keeps need a new custodian.
        ...(await this.custodians.recordIneligible(
          tx,
          userId,
          outcome.lock ? undefined : [...new Set(settling.map(({ companyId }) => companyId))],
        )),
      ];
      await markSettled(
        tx,
        settling.map(({ id }) => id),
      );
      return noticeIds;
    });
    this.notifications.dispatchAll(noticeIds);
  }

  /** Active holders of each guarded role at each company the person holds it, without them. */
  private async countOtherHolders(
    tx: Prisma.TransactionClient,
    userId: string,
    roles: IHeldRole[],
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    for (const { companyId, role } of roles) {
      const count = await tx.userCompanyRole.count({
        where: {
          companyId,
          role: role as ECompanyRole,
          userId: { not: userId },
          user: ACTIVE_USER_WHERE,
        },
      });
      counts.set(`${companyId}:${role}`, count);
    }
    return counts;
  }

  /** QT-43.2, QT-10 a: locked, every session ended, the owner mailed with the reason. */
  private async lock(
    tx: Prisma.TransactionClient,
    userId: string,
    lastWorkingDay: string | null,
    roles: IHeldRole[],
    audit: IAuditContext,
  ): Promise<string[]> {
    const lockedAt = new Date();
    const { count } = await tx.user.updateMany({
      where: { id: userId, status: UserStatus.ACTIVE },
      data: { status: UserStatus.LOCKED, lockedAt, lockedById: null, isEmergencyLocked: false },
    });
    if (count === 0) {
      return [];
    }
    await this.sessions.endAllOf(
      userId,
      { reason: SessionEndReason.ACCOUNT_LOCKED, endedById: null },
      tx,
    );
    const noticeId = await this.notifications.record(tx, {
      kind: ENotificationKind.AccountLocked,
      recipientUserId: userId,
      payload: {
        at: lockedAt.toISOString(),
        isEmergency: false,
        ...(lastWorkingDay ? { lastWorkingDay } : {}),
      },
    });
    await this.auditLog.record(tx, audit, {
      action: EAuditAction.Update,
      objectType: EAuditObjectType.User,
      module: EAuditModule.Fin01,
      objectId: userId,
      companyId: null,
      relatedCompanyIds: [...new Set(roles.map(({ companyId }) => companyId))],
      before: { status: UserStatus.ACTIVE, lockedAt: null },
      after: {
        status: UserStatus.LOCKED,
        lockedAt: lockedAt.toISOString(),
        isEmergencyLocked: false,
        reason: 'RESIGNED',
      },
    });
    return [noticeId];
  }

  /** QT-43.2a b: the roles of the companies just left; the directors hear of the seven. */
  private async removeRoles(
    tx: Prisma.TransactionClient,
    userId: string,
    personName: string,
    removals: IHeldRole[],
    nameOf: (companyId: string) => string,
    audit: IAuditContext,
  ): Promise<string[]> {
    if (removals.length === 0) {
      return [];
    }
    const noticeIds: string[] = [];
    for (const { companyId, role } of removals) {
      const kept = await tx.userCompanyRole.findMany({
        where: { userId, companyId },
        select: { role: true },
      });
      await tx.userCompanyRole.delete({
        where: { userId_companyId_role: { userId, companyId, role: role as ECompanyRole } },
      });
      if (isImmediateNoticeRole(role as ECompanyRole)) {
        const recipients = await this.controlRecipients.findForRoleAssignment(
          tx,
          userId,
          companyId,
          role as ECompanyRole,
        );
        const roleName = await tx.companyRoleDefinition.findUnique({
          where: { code: role as ECompanyRole },
          select: { displayName: true },
        });
        noticeIds.push(
          ...(await this.notifications.recordForAll(tx, recipients, {
            kind: ENotificationKind.RoleRemovedControl,
            payload: {
              actor: 'Hệ thống',
              accountName: personName,
              roleName: roleName?.displayName ?? role,
              companyName: nameOf(companyId),
              at: new Date().toISOString(),
            },
          })),
        );
      }
      await this.auditLog.record(tx, audit, {
        action: EAuditAction.Delete,
        objectType: EAuditObjectType.UserCompanyRole,
        module: EAuditModule.Fin01,
        objectId: `${userId}:${companyId}`,
        companyId,
        before: {
          userId,
          companyId,
          roles: kept.map((row) => row.role),
          // As a removal by hand: a deletion keeps no `after`.
          removedRoles: [role],
        },
        after: {
          userId,
          companyId,
          roles: kept.map((row) => row.role).filter((left) => left !== role),
        },
      });
    }
    await this.sessions.endAllOf(
      userId,
      { reason: SessionEndReason.ROLE_CHANGED, endedById: null },
      tx,
    );
    return noticeIds;
  }

  /**
   * QT-43.2c, Bảng 3.3a: a company left without an active administrator is told to the director of
   * the root company and its own; one left without a director, to every other active director.
   * One notice per person, listing the companies; never to the person who resigned.
   */
  private async reportLostHolders(
    tx: Prisma.TransactionClient,
    userId: string,
    personName: string,
    { lostAdministratorAt, lostCeoAt }: IPersonOutcome,
    nameOf: (companyId: string) => string,
  ): Promise<string[]> {
    if (lostAdministratorAt.length === 0 && lostCeoAt.length === 0) {
      return [];
    }
    const directors = await tx.userCompanyRole.findMany({
      where: { role: ECompanyRole.Ceo, user: ACTIVE_USER_WHERE, userId: { not: userId } },
      select: { userId: true, companyId: true, company: { select: { parentCompanyId: true } } },
    });
    const noticeIds: string[] = [];
    const tell = async (
      recipientIds: string[],
      lost: 'ADMINISTRATOR' | 'CEO',
      companyIds: string[],
    ): Promise<void> => {
      for (const recipientId of new Set(recipientIds)) {
        noticeIds.push(
          await this.notifications.record(tx, {
            kind: ENotificationKind.CompanyLostLastHolderControl,
            recipientUserId: recipientId,
            payload: { personName, lost, companyNames: companyIds.map(nameOf) },
          }),
        );
      }
    };
    if (lostAdministratorAt.length > 0) {
      const recipients = directors
        .filter(
          ({ companyId, company }) =>
            company.parentCompanyId === null || lostAdministratorAt.includes(companyId),
        )
        .map(({ userId: id }) => id);
      await tell(recipients, 'ADMINISTRATOR', lostAdministratorAt);
    }
    if (lostCeoAt.length > 0) {
      await tell(
        directors.map(({ userId: id }) => id),
        'CEO',
        lostCeoAt,
      );
    }
    return noticeIds;
  }
}
