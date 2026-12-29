import { EAuditAction, EDepartmentStatus, IDepartment } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { EmployeeStatus, Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { UsersService } from '../users/users.service';
import { composeDepartmentEntry, composeWriter, IWriter } from './department-store';
import { workingCompanyOf } from './department-tree.service';
import { DepartmentVersionsService } from './department-versions.service';
import { departmentRefusal, isDepartmentReferenceBroken } from './department.errors';
import { findStaffLeft } from './department.rules';
import { DEPARTMENT_SELECT, TDepartmentRow, toDepartment } from './department.view';

/**
 * "Ngừng dùng", "Dùng lại" and "Xóa" of a department of the working company (FIN-01 UC 4.7,
 * steps 5 and 6; QT-20). Each reads its rule and writes in one serializable transaction, with
 * its audit line.
 */
@Injectable()
export class DepartmentStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly versions: DepartmentVersionsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * Step 5, the moment "Ngừng dùng" is pressed: 5a and 5c are answered before the question is asked.
   * Changes nothing.
   */
  async checkDeactivation(user: IAuthUser, id: string, audit: IAuditContext): Promise<void> {
    const companyId = workingCompanyOf(user);
    const current = await this.versions.findCurrent(this.prisma, companyId, id, audit);
    if (current.status === EDepartmentStatus.Inactive) {
      await this.versions.settleDone(this.prisma, companyId, current, audit);
      return;
    }
    await this.assertMayStop(this.prisma, companyId, current);
  }

  /** Step 5, "Ngừng dùng": 5a and 5c are read where the change is written. */
  async deactivate(user: IAuthUser, id: string, audit: IAuditContext): Promise<IDepartment> {
    const writer = composeWriter(user, (await this.users.findOne(user.id)).name, audit);
    return this.prisma.serializable(async (tx) => {
      const current = await this.versions.findCurrent(tx, writer.companyId, id, audit);
      if (current.status === EDepartmentStatus.Inactive) {
        await this.versions.settleDone(tx, writer.companyId, current, audit);
        return toDepartment(current);
      }
      await this.assertMayStop(tx, writer.companyId, current);
      return this.changeStatus(tx, writer, current, EDepartmentStatus.Inactive);
    });
  }

  /** Step 5, "Dùng lại": refused while the parent is inactive (5b, QT-20 c). */
  async reactivate(user: IAuthUser, id: string, audit: IAuditContext): Promise<IDepartment> {
    const writer = composeWriter(user, (await this.users.findOne(user.id)).name, audit);
    return this.prisma.serializable(async (tx) => {
      const current = await this.versions.findCurrent(tx, writer.companyId, id, audit);
      if (current.status === EDepartmentStatus.Active) {
        await this.versions.settleDone(tx, writer.companyId, current, audit);
        return toDepartment(current);
      }
      const parent =
        current.parentId === null
          ? null
          : await tx.department.findUnique({
              where: { id: current.parentId },
              select: { code: true, status: true },
            });
      if (parent?.status === EDepartmentStatus.Inactive) {
        throw departmentRefusal.parentInactive(parent.code);
      }
      return this.changeStatus(tx, writer, current, EDepartmentStatus.Active);
    });
  }

  /**
   * Step 6: only a department nothing uses (6a, QT-20 a): no employee record, working or not,
   * and no child. Vouchers do not exist yet. Pressed twice by one person, it is done once.
   */
  async remove(user: IAuthUser, id: string, audit: IAuditContext): Promise<void> {
    const writer = composeWriter(user, (await this.users.findOne(user.id)).name, audit);
    await this.orInUse(() => this.removeIn(writer, id));
  }

  /** E09: a child or a record added by a save that committed first keeps the department in use. */
  private async orInUse(work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      throw isDepartmentReferenceBroken(error) ? departmentRefusal.inUse() : error;
    }
  }

  private async removeIn(writer: IWriter, id: string): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      if (await this.versions.isRemovedByCaller(tx, writer.companyId, id, writer.audit)) {
        return;
      }
      const current = await this.versions.findCurrent(tx, writer.companyId, id, writer.audit);
      const records = await tx.employee.count({
        where: { companyId: writer.companyId, departmentId: id },
      });
      const children = await tx.department.count({
        where: { companyId: writer.companyId, parentId: id },
      });
      if (records > 0 || children > 0) {
        throw departmentRefusal.inUse();
      }
      await tx.department.delete({ where: { id } });
      await this.auditLog.record(
        tx,
        writer.audit,
        composeDepartmentEntry(EAuditAction.Delete, id, writer.companyId, {
          before: {
            code: current.code,
            name: current.name,
            parentId: current.parentId,
            headUserId: current.headUserId,
            status: current.status,
          },
        }),
      );
    });
  }

  /**
   * An active department stops with no active child (5a, QT-20 b), nobody working in it
   * and no head (5c, QT-20 e). A record of someone who left does not hold it.
   */
  private async assertMayStop(
    tx: Prisma.TransactionClient,
    companyId: string,
    { id, name, headUserId }: TDepartmentRow & { headUserId: string | null },
  ): Promise<void> {
    const activeChildren = await tx.department.count({
      where: { companyId, parentId: id, status: EDepartmentStatus.Active },
    });
    if (activeChildren > 0) {
      throw departmentRefusal.hasActiveChildren();
    }
    const activeEmployees = await tx.employee.count({
      where: { companyId, departmentId: id, status: EmployeeStatus.ACTIVE },
    });
    const left = findStaffLeft({ activeEmployees, headUserId });
    if (left.length > 0) {
      throw departmentRefusal.hasStaff(name, left);
    }
  }

  private async changeStatus(
    tx: Prisma.TransactionClient,
    { companyId, audit }: IWriter,
    current: { id: string; status: EDepartmentStatus },
    to: EDepartmentStatus,
  ): Promise<IDepartment> {
    const { count } = await tx.department.updateMany({
      where: { id: current.id, status: current.status },
      data: { status: to },
    });
    if (count === 0) {
      // Not reached by two presses at once: the serializable transaction of the later runs again.
      throw new Error('The department changed inside the transaction that read it');
    }
    await this.auditLog.record(
      tx,
      audit,
      composeDepartmentEntry(EAuditAction.Update, current.id, companyId, {
        before: { status: current.status },
        after: { status: to },
      }),
    );
    const saved = await tx.department.findUniqueOrThrow({
      where: { id: current.id },
      select: DEPARTMENT_SELECT,
    });
    return toDepartment(saved);
  }
}
