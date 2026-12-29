import { EAuditObjectType } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { StaleRecordService } from '../access-control/stale-record.service';
import { departmentRefusal } from './department.errors';
import { DEPARTMENT_SELECT, TDepartmentRow } from './department.view';

/** FIN-01 mục 6 dòng 7: a department deleted since the page read it. */
@Injectable()
export class DepartmentVersionsService {
  constructor(private readonly staleRecords: StaleRecordService) {}

  /**
   * A department of the working company, as a write reads it; one deleted since names who deleted it
   * (MSG-CHUNG-10). One of another company is not found, there or deleted.
   */
  async findCurrent(
    db: Prisma.TransactionClient,
    companyId: string,
    id: string,
    audit: IAuditContext,
  ): Promise<TDepartmentRow & { headUserId: string | null }> {
    const current = await db.department.findFirst({
      where: { id, companyId },
      select: { ...DEPARTMENT_SELECT, headUserId: true },
    });
    return current ?? this.refuseMissing(db, companyId, id, audit);
  }

  /** The refusal of a department `findCurrent` did not find. */
  async refuseMissing(
    db: Prisma.TransactionClient,
    companyId: string,
    id: string,
    audit: IAuditContext,
  ): Promise<never> {
    const record = { objectType: EAuditObjectType.Department, objectId: id, companyId };
    const removal = await this.staleRecords.describeRemoval(db, record, audit);
    if (!removal) {
      throw new NotFoundException('Department not found');
    }
    const { code } = removal.values;
    throw departmentRefusal.removed([typeof code === 'string' ? code : '', ...removal.mentions]);
  }
}
