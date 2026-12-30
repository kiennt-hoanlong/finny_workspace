import { EAuditAction, EAuditObjectType, EDepartmentStatus } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import {
  IVersionedRecord,
  matchStatusMove,
  RecordVersionsService,
  TWriteVerdict,
} from '../access-control/record-versions.service';
import { IRecordRemoval, StaleRecordService } from '../access-control/stale-record.service';
import { departmentRefusal } from './department.errors';
import { DEPARTMENT_SELECT, TDepartmentRow } from './department.view';

/** A department as a refusal names it: "Phòng ban QC" (FIN-01 mục 7.2 điểm 3). */
const composeRecord = (companyId: string, row: TDepartmentRow): IVersionedRecord => ({
  objectType: EAuditObjectType.Department,
  objectId: row.id,
  companyId,
  names: [row.code],
  updatedAt: row.updatedAt,
});

/** FIN-01 mục 6 dòng 7, 12: a department changed, deleted, stopped or back in use since it was read. */
@Injectable()
export class DepartmentVersionsService {
  constructor(
    private readonly staleRecords: StaleRecordService,
    private readonly versions: RecordVersionsService,
  ) {}

  /** `repeat`: the caller saved this very content already. */
  assertFresh(
    tx: Prisma.TransactionClient,
    companyId: string,
    row: TDepartmentRow,
    edit: { expectedUpdatedAt: string; isSameAsSent: boolean },
    audit: IAuditContext,
  ): Promise<TWriteVerdict> {
    const { expectedUpdatedAt, isSameAsSent } = edit;
    const record = composeRecord(companyId, row);
    return this.versions.assertFresh(tx, record, expectedUpdatedAt, audit, isSameAsSent);
  }

  /** The department already has the status asked for: done by the caller, or refused. */
  async settleDone(
    tx: Prisma.TransactionClient,
    companyId: string,
    row: TDepartmentRow,
    audit: IAuditContext,
  ): Promise<void> {
    const { Active, Inactive } = EDepartmentStatus;
    const from = row.status === Active ? Inactive : Active;
    await this.versions.settleDone(
      tx,
      { ...composeRecord(companyId, row), actions: [EAuditAction.Update] },
      audit,
      { match: matchStatusMove(from, row.status), alreadyDone: departmentRefusal.statusChanged },
    );
  }

  /** The caller deleted it: "Xóa" pressed twice is done, not refused. */
  async isRemovedByCaller(
    db: Prisma.TransactionClient,
    companyId: string,
    id: string,
    audit: IAuditContext,
  ): Promise<boolean> {
    return (await this.findRemoval(db, companyId, id, audit))?.isOwn ?? false;
  }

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
    const removal = await this.findRemoval(db, companyId, id, audit);
    if (!removal) {
      throw new NotFoundException('Department not found');
    }
    const { code } = removal.values;
    throw departmentRefusal.removed([typeof code === 'string' ? code : '', ...removal.mentions]);
  }

  private findRemoval(
    db: Prisma.TransactionClient,
    companyId: string,
    id: string,
    audit: IAuditContext,
  ): Promise<IRecordRemoval | null> {
    const record = { objectType: EAuditObjectType.Department, objectId: id, companyId };
    return this.staleRecords.describeRemoval(db, record, audit);
  }
}
