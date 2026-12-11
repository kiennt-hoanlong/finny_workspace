import {
  EApiErrorCode,
  EAuditAction,
  EDepartmentStatus,
  IApiFieldError,
  IDepartment,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { isAtOrBelow } from '../../common/rules/tree';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { UsersService } from '../users/users.service';
import {
  composeDepartmentEntry,
  composeWriter,
  findCurrentDepartment,
  IDepartmentValues,
  IWriter,
} from './department-store';
import {
  departmentRefusal,
  isDepartmentCodeTaken,
  isDepartmentReferenceBroken,
} from './department.errors';
import { checkDepartmentFields, checkHeadCandidate } from './department.rules';
import { DEPARTMENT_SELECT, toDepartment } from './department.view';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

/** The head as it changes: `null` is nobody. */
interface IHeadChange {
  departmentName: string;
  fromUserId: string | null;
  toUserId: string | null;
}

/**
 * Adding and editing departments of the working company (FIN-01 UC 4.7, steps 2 to 4, sequence
 * diagram 15). Each save reads its rules and writes in one serializable transaction, with its
 * audit line and notices (QT-17); mails leave after it.
 */
@Injectable()
export class DepartmentWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Steps 2 and 3: every broken field at once; a head chosen is reported (QT-17 e). */
  async create(
    user: IAuthUser,
    dto: CreateDepartmentDto,
    audit: IAuditContext,
  ): Promise<IDepartment> {
    const writer = composeWriter(user, (await this.users.findOne(user.id)).name, audit);
    return this.save(() =>
      this.prisma.serializable(async (tx) => {
        const errors = checkDepartmentFields(dto, () => true);
        if (errors.every(({ field }) => field !== 'code')) {
          errors.push(...(await this.checkCodeFree(tx, writer.companyId, dto.code)));
        }
        if (dto.parentId !== null) {
          errors.push(...(await this.checkParent(tx, writer.companyId, null, dto.parentId)));
        }
        const head = await this.checkHead(tx, writer, dto.headEmployeeId);
        errors.push(...head.errors);
        if (errors.length > 0) {
          throw fieldsRejected(errors);
        }
        const created = await tx.department.create({
          data: {
            companyId: writer.companyId,
            code: dto.code,
            name: dto.name,
            parentId: dto.parentId,
            headUserId: head.userId,
          },
          select: DEPARTMENT_SELECT,
        });
        const noticeIds = await this.recordHeadNotice(tx, writer, {
          departmentName: created.name,
          fromUserId: null,
          toUserId: head.userId,
        });
        await this.auditLog.record(
          tx,
          writer.audit,
          composeDepartmentEntry(EAuditAction.Create, created.id, writer.companyId, {
            after: {
              code: created.code,
              name: created.name,
              parentId: created.parentId,
              headUserId: head.userId,
              status: created.status,
            },
          }),
        );
        return { department: toDepartment(created), noticeIds };
      }),
    );
  }

  /**
   * Step 4: the code and the company stay; only the fields whose value changed are checked, so a
   * head kept as is stays even when no longer eligible (QT-17 f, g).
   */
  async update(
    user: IAuthUser,
    id: string,
    dto: UpdateDepartmentDto,
    audit: IAuditContext,
  ): Promise<IDepartment> {
    const writer = composeWriter(user, (await this.users.findOne(user.id)).name, audit);
    return this.save(() =>
      this.prisma.serializable(async (tx) => {
        const current = await findCurrentDepartment(tx, writer.companyId, id);
        if (current.updatedAt.getTime() !== new Date(dto.updatedAt).getTime()) {
          throw departmentRefusal.changed();
        }
        const changed = {
          name: dto.name !== current.name,
          parentId: dto.parentId !== current.parentId,
          head: dto.headEmployeeId !== (current.head?.id ?? null),
        };
        const errors = checkDepartmentFields(dto, (key) => key === 'name' && changed.name);
        if (changed.parentId && dto.parentId !== null) {
          errors.push(...(await this.checkParent(tx, writer.companyId, id, dto.parentId)));
        }
        const head = changed.head
          ? await this.checkHead(tx, writer, dto.headEmployeeId)
          : { userId: current.headUserId, errors: [] };
        errors.push(...head.errors);
        if (errors.length > 0) {
          throw fieldsRejected(errors);
        }
        if (!changed.name && !changed.parentId && !changed.head) {
          return { department: toDepartment(current), noticeIds: [] };
        }
        const { count } = await tx.department.updateMany({
          where: { id, updatedAt: current.updatedAt },
          data: { name: dto.name, parentId: dto.parentId, headUserId: head.userId },
        });
        if (count === 0) {
          throw departmentRefusal.changed();
        }
        const noticeIds = changed.head
          ? await this.recordHeadNotice(tx, writer, {
              departmentName: dto.name,
              fromUserId: current.headUserId,
              toUserId: head.userId,
            })
          : [];
        const before: IDepartmentValues = {
          ...(changed.name ? { name: current.name } : {}),
          ...(changed.parentId ? { parentId: current.parentId } : {}),
          ...(changed.head ? { headUserId: current.headUserId } : {}),
        };
        const after: IDepartmentValues = {
          ...(changed.name ? { name: dto.name } : {}),
          ...(changed.parentId ? { parentId: dto.parentId } : {}),
          ...(changed.head ? { headUserId: head.userId } : {}),
        };
        await this.auditLog.record(
          tx,
          writer.audit,
          composeDepartmentEntry(EAuditAction.Update, id, writer.companyId, { before, after }),
        );
        const saved = await tx.department.findUniqueOrThrow({
          where: { id },
          select: DEPARTMENT_SELECT,
        });
        return { department: toDepartment(saved), noticeIds };
      }),
    );
  }

  /** Sends the notices of a save once it is committed. */
  private async save(
    work: () => Promise<{ department: IDepartment; noticeIds: string[] }>,
  ): Promise<IDepartment> {
    try {
      const { department, noticeIds } = await work();
      this.notifications.dispatchAll(noticeIds);
      return department;
    } catch (error) {
      // QT-17 b, E07: the unique index decides between two saves of one code.
      if (isDepartmentCodeTaken(error)) {
        throw fieldsRejected([fieldError('code', EApiErrorCode.DepartmentCodeTaken)]);
      }
      // E09: the parent was deleted by a save that committed first.
      if (isDepartmentReferenceBroken(error)) {
        throw fieldsRejected([fieldError('parentId', EApiErrorCode.DepartmentParentInvalid)]);
      }
      throw error;
    }
  }

  /** QT-17 b: the code is free in the working company (3b). */
  private async checkCodeFree(
    tx: Prisma.TransactionClient,
    companyId: string,
    code: string,
  ): Promise<IApiFieldError[]> {
    const taken = await tx.department.count({ where: { companyId, code } });
    return taken > 0 ? [fieldError('code', EApiErrorCode.DepartmentCodeTaken)] : [];
  }

  /**
   * QT-17 c, QT-20 d: an active department of the same company, neither this one nor one below
   * it (3c). The whole tree is read, so a concurrent change of another parent collides (E08).
   */
  private async checkParent(
    tx: Prisma.TransactionClient,
    companyId: string,
    id: string | null,
    parentId: string,
  ): Promise<IApiFieldError[]> {
    const departments = await tx.department.findMany({
      where: { companyId },
      select: { id: true, parentId: true, status: true },
    });
    const parent = departments.find((department) => department.id === parentId);
    const parentOf = new Map(departments.map((department) => [department.id, department.parentId]));
    const isValid =
      parent?.status === EDepartmentStatus.Active &&
      (id === null || !isAtOrBelow(parentId, id, parentOf));
    return isValid ? [] : [fieldError('parentId', EApiErrorCode.DepartmentParentInvalid)];
  }

  /** 3d: the head chosen by employee record; the department stores the linked account. */
  private async checkHead(
    tx: Prisma.TransactionClient,
    { user, companyId }: IWriter,
    employeeId: string | null,
  ): Promise<{ userId: string | null; errors: IApiFieldError[] }> {
    if (employeeId === null) {
      return { userId: null, errors: [] };
    }
    const record = await tx.employee.findFirst({
      where: { id: employeeId, companyId },
      select: { status: true, userId: true, user: { select: { name: true } } },
    });
    const userId = record?.userId ?? null;
    const isUserActive =
      userId !== null && (await tx.user.count({ where: { id: userId, ...ACTIVE_USER_WHERE } })) > 0;
    const refusal = checkHeadCandidate(
      record && {
        status: record.status,
        userId,
        userName: record.user?.name ?? null,
        isUserActive,
      },
      user.id,
    );
    return refusal ? { userId: null, errors: [refusal] } : { userId, errors: [] };
  }

  /**
   * QT-17 e, Bảng 3.3a: a head set or changed, or removed, is reported to the director of the
   * company; never to the person it is about.
   */
  private async recordHeadNotice(
    tx: Prisma.TransactionClient,
    { companyId, actor }: IWriter,
    { departmentName, fromUserId, toUserId }: IHeadChange,
  ): Promise<string[]> {
    const subjectId = toUserId ?? fromUserId;
    if (subjectId === null || fromUserId === toUserId) {
      return [];
    }
    const company = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { name: true, shortName: true },
    });
    const at = new Date().toISOString();
    const notice = { actor, departmentName, companyName: displayCompanyName(company), at };
    const recipients = await this.controlRecipients.findForCompanyChange(tx, companyId, [
      subjectId,
    ]);
    if (toUserId === null) {
      return this.notifications.recordForAll(tx, recipients, {
        kind: ENotificationKind.DepartmentHeadRemovedControl,
        payload: notice,
      });
    }
    const { name: headName } = await tx.user.findUniqueOrThrow({
      where: { id: toUserId },
      select: { name: true },
    });
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.DepartmentHeadSetControl,
      payload: { ...notice, headName },
    });
  }
}
