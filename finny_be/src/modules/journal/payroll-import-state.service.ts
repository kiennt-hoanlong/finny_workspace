import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EJournalEntryStatus,
  EPayrollImportStatus,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { payrollImportErrors } from './payroll-import.errors';
import { toSalaryMonth } from './payroll-import.view';

type TTx = Prisma.TransactionClient;

/** Who acts on an import, and when: one moment for every column the action writes. */
export interface IPayrollImportActor {
  companyId: string;
  actorId: string;
  at: Date;
}

export interface ILockedPayrollImport {
  id: string;
  status: EPayrollImportStatus;
  version: number;
  /** `YYYY-MM`. */
  salaryMonth: string;
  fileName: string;
  employeeCount: number;
  skippedCount: number;
}

/** The import row: held while it is acted on, and moved to its next status. */
@Injectable()
export class PayrollImportStateService {
  /**
   * The row FOR UPDATE, before any of its entries is locked, then read: of two people who act on
   * one import, the second waits here and finds what the first one did.
   */
  async lock(tx: TTx, companyId: string, id: string): Promise<ILockedPayrollImport> {
    await tx.$queryRaw`
      SELECT "id" FROM "payroll_imports"
      WHERE "id" = ${id} AND "companyId" = ${companyId}
      FOR UPDATE`;
    const row = await tx.payrollImport.findFirst({
      where: { id, companyId },
      select: {
        id: true,
        status: true,
        version: true,
        salaryMonth: true,
        storedFile: { select: { fileName: true } },
        employeeCount: true,
        skippedCount: true,
      },
    });
    if (row === null) {
      throw payrollImportErrors.notFound();
    }
    const { salaryMonth, storedFile, ...rest } = row;
    return { ...rest, salaryMonth: toSalaryMonth(salaryMonth), fileName: storedFile.fileName };
  }

  /** The status first: an import someone else posted has another version too, and says why. */
  assertDraft({ status, version }: ILockedPayrollImport, readVersion: number): void {
    if (status !== EPayrollImportStatus.Draft) {
      throw payrollImportErrors.notDraft();
    }
    if (version !== readVersion) {
      throw payrollImportErrors.stale();
    }
  }

  assertPosted({ status, version }: ILockedPayrollImport, readVersion: number): void {
    if (status !== EPayrollImportStatus.Posted) {
      throw payrollImportErrors.notPosted();
    }
    if (version !== readVersion) {
      throw payrollImportErrors.stale();
    }
  }

  /** QT-82 g: the month can be imported again from here on. */
  async cancel(
    tx: TTx,
    { companyId, actorId, at }: IPayrollImportActor,
    { id, reason, cancelledEntryCount }: ICancelledPayrollImport,
  ): Promise<IAuditEntry> {
    const moved = await tx.payrollImport.updateMany({
      where: { id, companyId, status: EPayrollImportStatus.Posted },
      data: {
        status: EPayrollImportStatus.Cancelled,
        cancelledById: actorId,
        cancelledAt: at,
        cancelReason: reason,
        version: { increment: 1 },
      },
    });
    if (moved.count !== 1) {
      throw new Error(`The payroll import ${id} could not be cancelled`);
    }
    return {
      action: EAuditAction.Cancel,
      objectType: EAuditObjectType.PayrollImport,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId,
      before: { status: EPayrollImportStatus.Posted },
      after: { status: EPayrollImportStatus.Cancelled, reason, cancelledEntryCount },
    };
  }

  /**
   * Data-design 3.15: an entry of an import was cancelled on its own. When it was the last one in
   * the books, the import goes with it, so that the month can be imported again. The import may have
   * gone before: an entry reversed then comes back when its reversal is cancelled. Under the lock of
   * the books, which every such cancellation holds.
   */
  async cancelWhenEmpty(
    tx: TTx,
    actor: IPayrollImportActor,
    { id, reason }: { id: string; reason: string },
  ): Promise<IAuditEntry[]> {
    const emptied = await tx.payrollImport.count({
      where: {
        id,
        companyId: actor.companyId,
        status: EPayrollImportStatus.Posted,
        journalEntries: { none: { status: EJournalEntryStatus.Posted } },
      },
    });
    return emptied === 0
      ? []
      : [await this.cancel(tx, actor, { id, reason, cancelledEntryCount: 1 })];
  }
}

interface ICancelledPayrollImport {
  id: string;
  reason: string;
  /** The entries this very action cancelled, not those cancelled or reversed before it. */
  cancelledEntryCount: number;
}
