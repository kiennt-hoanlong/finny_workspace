import {
  EApiErrorCode,
  EAuditAction,
  EDepartmentStatus,
  IApiFieldError,
  IDepartmentSaved,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOfColumn } from '../../common/rules/calendar';
import { displayCompanyName } from '../../common/rules/company-name';
import { isAtOrBelow } from '../../common/rules/tree';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { UsersService } from '../users/users.service';
import { DepartmentNoticesService } from './department-notices.service';
import {
  composeDepartmentEntry,
  composeWriter,
  IDepartmentValues,
  IWriter,
} from './department-store';
import { DepartmentVersionsService } from './department-versions.service';
import {
  isDepartmentCodeTaken,
  isDepartmentReferenceBroken,
  isHrFlagTaken,
} from './department.errors';
import { checkDepartmentFields, checkHeadCandidate, checkInactiveLocks } from './department.rules';
import { DEPARTMENT_SELECT, TDepartmentRow, toDepartment } from './department.view';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

/** `roleNoticeIds`: what the administrators were told about the new head (3e). */
const toSaved = (row: TDepartmentRow, roleNoticeIds: string[]): IDepartmentSaved => ({
  ...toDepartment(row),
  isHeadWithoutRoleReported: roleNoticeIds.length > 0,
});

/**
 * Adding and editing departments of the working company (FIN-01 UC 4.7, steps 2 to 4, sequence
 * diagram 15). Each save reads its rules and writes in one serializable transaction, with its
 * audit line and notices (QT-17); mails leave after it. The mark "Là Bộ phận Nhân sự" goes on one
 * department a company at most (QT-17 h, 3f).
 */
@Injectable()
export class DepartmentWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly versions: DepartmentVersionsService,
    private readonly notifications: NotificationsService,
    private readonly notices: DepartmentNoticesService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Steps 2 and 3: every broken field at once; a head chosen is reported (QT-17 e). */
  async create(
    user: IAuthUser,
    dto: CreateDepartmentDto,
    audit: IAuditContext,
  ): Promise<IDepartmentSaved> {
    const writer = composeWriter(user, (await this.users.findOne(user.id)).name, audit);
    return this.save(writer.companyId, dto.code, () =>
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
        const isHrDepartment = dto.isHrDepartment ?? false;
        if (isHrDepartment) {
          errors.push(...(await this.checkHrFlagFree(tx, writer.companyId, null)));
        }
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
            isHrDepartment,
          },
          select: DEPARTMENT_SELECT,
        });
        const headChange = {
          departmentName: created.name,
          fromUserId: null,
          toUserId: head.userId,
        };
        const roleNoticeIds = await this.notices.recordHeadWithoutRole(tx, writer, headChange);
        const noticeIds = [
          ...roleNoticeIds,
          ...(await this.notices.recordHeadChange(tx, writer, headChange)),
          ...(await this.notices.recordHrFlagChange(tx, writer, {
            departmentName: created.name,
            headUserId: head.userId,
            from: false,
            to: isHrDepartment,
          })),
        ];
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
              isHrDepartment,
            },
          }),
        );
        return { department: toSaved(created, roleNoticeIds), noticeIds };
      }),
    );
  }

  /**
   * Step 4: the code and the company stay; only the fields whose value changed are checked, so a
   * head kept as is stays even when no longer eligible (QT-17 f, g). An inactive department takes only
   * the mark "Là Bộ phận Nhân sự".
   */
  async update(
    user: IAuthUser,
    id: string,
    dto: UpdateDepartmentDto,
    audit: IAuditContext,
  ): Promise<IDepartmentSaved> {
    const writer = composeWriter(user, (await this.users.findOne(user.id)).name, audit);
    return this.save(writer.companyId, null, () =>
      this.prisma.serializable(async (tx) => {
        const current = await this.versions.findCurrent(tx, writer.companyId, id, audit);
        const isHrDepartment = dto.isHrDepartment ?? current.isHrDepartment;
        const changed = {
          name: dto.name !== current.name,
          parentId: dto.parentId !== current.parentId,
          head: dto.headEmployeeId !== (current.head?.id ?? null),
          hrFlag: isHrDepartment !== current.isHrDepartment,
        };
        const isSameAsSent = !Object.values(changed).includes(true);
        const edit = { expectedUpdatedAt: dto.updatedAt, isSameAsSent };
        if (
          (await this.versions.assertFresh(tx, writer.companyId, current, edit, audit)) === 'repeat'
        ) {
          return { department: toSaved(current, []), noticeIds: [] };
        }
        const locked = checkInactiveLocks(current.status, changed);
        if (locked.length > 0) {
          throw fieldsRejected(locked);
        }
        const errors = checkDepartmentFields(dto, (key) => key === 'name' && changed.name);
        if (changed.parentId && dto.parentId !== null) {
          errors.push(...(await this.checkParent(tx, writer.companyId, id, dto.parentId)));
        }
        const head = changed.head
          ? await this.checkHead(tx, writer, dto.headEmployeeId)
          : { userId: current.headUserId, errors: [] };
        errors.push(...head.errors);
        if (changed.hrFlag && isHrDepartment) {
          errors.push(...(await this.checkHrFlagFree(tx, writer.companyId, id)));
        }
        if (errors.length > 0) {
          throw fieldsRejected(errors);
        }
        if (isSameAsSent) {
          return { department: toSaved(current, []), noticeIds: [] };
        }
        const { count } = await tx.department.updateMany({
          where: { id, updatedAt: current.updatedAt },
          data: {
            name: dto.name,
            parentId: dto.parentId,
            headUserId: head.userId,
            isHrDepartment,
          },
        });
        if (count === 0) {
          // Not reached by two saves at once: the serializable transaction of the later runs again.
          throw new Error('The department changed inside the transaction that read it');
        }
        const headChange = {
          departmentName: dto.name,
          fromUserId: current.headUserId,
          toUserId: head.userId,
        };
        const roleNoticeIds = await this.notices.recordHeadWithoutRole(tx, writer, headChange);
        const noticeIds = [
          ...roleNoticeIds,
          ...(await this.notices.recordHeadChange(tx, writer, headChange)),
          ...(await this.notices.recordHrFlagChange(tx, writer, {
            departmentName: dto.name,
            headUserId: head.userId,
            from: current.isHrDepartment,
            to: isHrDepartment,
          })),
        ];
        const before: IDepartmentValues = {
          ...(changed.name ? { name: current.name } : {}),
          ...(changed.parentId ? { parentId: current.parentId } : {}),
          ...(changed.head ? { headUserId: current.headUserId } : {}),
          ...(changed.hrFlag ? { isHrDepartment: current.isHrDepartment } : {}),
        };
        const after: IDepartmentValues = {
          ...(changed.name ? { name: dto.name } : {}),
          ...(changed.parentId ? { parentId: dto.parentId } : {}),
          ...(changed.head ? { headUserId: head.userId } : {}),
          ...(changed.hrFlag ? { isHrDepartment } : {}),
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
        return { department: toSaved(saved, roleNoticeIds), noticeIds };
      }),
    );
  }

  /**
   * Sends the notices of a save once it is committed. `code` is the new one, `null` on an edit. A
   * mark or a code taken when the save was refused and free again since is saved once more.
   */
  private async save(
    companyId: string,
    code: string | null,
    work: () => Promise<{ department: IDepartmentSaved; noticeIds: string[] }>,
    isRetry = false,
  ): Promise<IDepartmentSaved> {
    try {
      const { department, noticeIds } = await work();
      this.notifications.dispatchAll(noticeIds);
      return department;
    } catch (error) {
      // QT-17 h, E38: the unique index decides between two saves that mark two departments.
      if (!isDepartmentCodeTaken(error) && isHrFlagTaken(error)) {
        const errors = await this.checkHrFlagFree(this.prisma, companyId, null);
        if (errors.length === 0 && !isRetry) {
          return this.save(companyId, code, work, true);
        }
        throw errors.length > 0 ? fieldsRejected(errors) : error;
      }
      // QT-17 b, E07: the unique index decides between two saves of one code.
      if (code !== null && isDepartmentCodeTaken(error)) {
        const errors = await this.checkCodeFree(this.prisma, companyId, code);
        if (errors.length === 0 && !isRetry) {
          return this.save(companyId, code, work, true);
        }
        throw errors.length > 0 ? fieldsRejected(errors) : error;
      }
      // E09: the parent was deleted by a save that committed first.
      if (isDepartmentReferenceBroken(error)) {
        throw fieldsRejected([fieldError('parentId', EApiErrorCode.DepartmentParentInvalid)]);
      }
      throw error;
    }
  }

  /**
   * QT-17 h, 3f: no other department of the company carries the mark "Là Bộ phận Nhân sự". The
   * sentence names the company and the code of the one that does.
   */
  private async checkHrFlagFree(
    tx: Prisma.TransactionClient,
    companyId: string,
    id: string | null,
  ): Promise<IApiFieldError[]> {
    const marked = await tx.department.findFirst({
      where: { companyId, isHrDepartment: true, ...(id === null ? {} : { id: { not: id } }) },
      select: { code: true, company: { select: { name: true, shortName: true } } },
    });
    return marked
      ? [
          fieldError('isHrDepartment', EApiErrorCode.DepartmentHrFlagTaken, [
            displayCompanyName(marked.company),
            marked.code,
          ]),
        ]
      : [];
  }

  /** QT-17 b: the code is free in the working company; the sentence of 3b names both. */
  private async checkCodeFree(
    tx: Prisma.TransactionClient,
    companyId: string,
    code: string,
  ): Promise<IApiFieldError[]> {
    const taken = await tx.department.findUnique({
      where: { companyId_code: { companyId, code } },
      select: { code: true, company: { select: { name: true, shortName: true } } },
    });
    return taken
      ? [
          fieldError('code', EApiErrorCode.DepartmentCodeTaken, [
            displayCompanyName(taken.company),
            taken.code,
          ]),
        ]
      : [];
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
      select: {
        status: true,
        userId: true,
        resignationDate: true,
        user: { select: { name: true } },
        company: { select: { name: true, shortName: true } },
      },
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
        resignationDate:
          record.resignationDate === null ? null : calendarDateOfColumn(record.resignationDate),
        companyName: displayCompanyName(record.company),
      },
      user.id,
    );
    return refusal ? { userId: null, errors: [refusal] } : { userId, errors: [] };
  }
}
