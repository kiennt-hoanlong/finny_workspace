import { EAuditAction, EAuditModule, EAuditObjectType, EPayrollImportStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { valuesOf } from '../audit-log/record-history.rules';
import { countImportEntries } from './import-entry-counts';
import { isImportUndone } from './import-state.rules';
import { IPayrollImportEntryRef, TPayrollPosting } from './payroll-import-posting.rules';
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
  /** Who posted entries of it last. */
  postedById: string | null;
  cancelledById: string | null;
  cancelReason: string | null;
}

interface ICancelledImport {
  id: string;
  /** `null` when its last draft was deleted, which asks for none. */
  reason: string | null;
  /** The entries this very action cancelled, not those cancelled or reversed before it. */
  cancelledEntryCount: number;
}

/**
 * The import row: held while it is acted on, and moved to its next status.
 *
 * An import is posted from its first entry on. How far it is ("Đã ghi sổ một phần") is told by its
 * drafts, counted when it is read. It is cancelled by "Hủy lần nhập", or with the last of its
 * entries when they are taken away one by one (1307-q2).
 */
@Injectable()
export class PayrollImportStateService {
  constructor(
    private readonly auditLog: AuditLogService,
    private readonly permissions: PermissionsService,
  ) {}

  /**
   * The row FOR UPDATE, before any of its entries is locked, then read: of two people who act on
   * one import, the second waits here and finds what the first one did. `null`: it is not there.
   */
  async find(tx: TTx, companyId: string, id: string): Promise<ILockedPayrollImport | null> {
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
        postedById: true,
        cancelledById: true,
        cancelReason: true,
      },
    });
    if (row === null) {
      return null;
    }
    const { salaryMonth, storedFile, ...rest } = row;
    return { ...rest, salaryMonth: toSalaryMonth(salaryMonth), fileName: storedFile.fileName };
  }

  /** As `find`, for whoever needs it to be there: one deleted since says who did it, and when. */
  async lock(tx: TTx, companyId: string, id: string): Promise<ILockedPayrollImport> {
    const locked = await this.find(tx, companyId, id);
    if (locked === null) {
      const removal = await this.findRemoval(tx, companyId, id);
      throw removal?.refusal ?? payrollImportErrors.notFound();
    }
    return locked;
  }

  /**
   * The import of an entry that is to be cancelled on its own, held before the entry is: whoever
   * posts, deletes or marks one of its drafts goes in that order. Nothing for any other entry.
   */
  async holdOf(tx: TTx, companyId: string, entryId: string): Promise<void> {
    // Settled when the entry is made: read before the locks.
    const entry = await tx.journalEntry.findFirst({
      where: { id: entryId, companyId },
      select: { payrollImportId: true },
    });
    if (entry !== null && entry.payrollImportId !== null) {
      await this.find(tx, companyId, entry.payrollImportId);
    }
  }

  /** Who deleted an import that is not there (MSG-CHUNG-10); `null` when nobody of the company did. */
  async findRemoval(
    tx: TTx,
    companyId: string,
    id: string,
  ): Promise<{ actorId: string | null; refusal: AppException } | null> {
    const line = await this.auditLog.findLastChange(tx, {
      objectType: EAuditObjectType.PayrollImport,
      objectId: id,
      companyId,
      actions: [EAuditAction.Delete],
    });
    if (line === null) {
      return null;
    }
    const { salaryMonth } = valuesOf(line.before);
    const who = await describeChangeActor(line, line.occurredAt, (change) =>
      this.permissions.findRoleOfChange(tx, change),
    );
    const month = typeof salaryMonth === 'string' ? salaryMonth : '';
    return { actorId: line.actorId, refusal: payrollImportErrors.removed([month, ...who]) };
  }

  /** The status first: an import someone else posted has another version too, and says why. */
  assertDraft(locked: ILockedPayrollImport, readVersion: number): void {
    if (locked.status !== EPayrollImportStatus.Draft) {
      throw payrollImportErrors.notDraft();
    }
    this.assertAsRead(locked, readVersion);
  }

  assertPosted(locked: ILockedPayrollImport, readVersion: number): void {
    if (locked.status !== EPayrollImportStatus.Posted) {
      throw payrollImportErrors.notPosted();
    }
    this.assertAsRead(locked, readVersion);
  }

  assertAsRead({ version }: ILockedPayrollImport, readVersion: number): void {
    if (version !== readVersion) {
      throw payrollImportErrors.stale();
    }
  }

  /** Every entry of the import, whatever became of it. */
  async readEntries(
    tx: TTx,
    companyId: string,
    payrollImportId: string,
  ): Promise<IPayrollImportEntryRef[]> {
    const rows = await tx.journalEntry.findMany({
      where: { companyId, payrollImportId },
      orderBy: { payrollEmployee: { code: 'asc' } },
      select: {
        id: true,
        payrollEmployee: { select: { code: true } },
        payrollImportRow: { select: { lineNo: true } },
      },
    });
    return rows.map(({ id, payrollEmployee, payrollImportRow }) => ({
      id,
      employeeCode: payrollEmployee?.code ?? '',
      fileLineNo: payrollImportRow?.lineNo ?? null,
    }));
  }

  /**
   * Entries of the import went into the books, all of its drafts or some of them. One cancelled stays
   * so: the backend before v0.4.0 leaves its drafts there when it cancels an import posted in part
   * (docs/operations.md, section 5). `entryId`: the draft posted on its own page (5d), which the log
   * names to tell it from a press of "Ghi sổ lần nhập".
   */
  async markPosted(
    tx: TTx,
    { companyId, actorId, at }: IPayrollImportActor,
    { id, status, version }: Pick<ILockedPayrollImport, 'id' | 'status' | 'version'>,
    { entryId, ...posting }: TPayrollPosting & { entryId?: string },
  ): Promise<IAuditEntry> {
    if (status === EPayrollImportStatus.Cancelled) {
      throw payrollImportErrors.notDraft();
    }
    const moved = await tx.payrollImport.updateMany({
      where: { id, companyId, status, version },
      data: {
        status: EPayrollImportStatus.Posted,
        postedById: actorId,
        postedAt: at,
        version: { increment: 1 },
      },
    });
    if (moved.count !== 1) {
      throw new Error(`The locked import ${id} could not be posted`);
    }
    const { postedCount, entryNumbers, documentNumbers } = posting;
    return {
      action: EAuditAction.Post,
      objectType: EAuditObjectType.PayrollImport,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId,
      before: { status, version },
      after: {
        status: EPayrollImportStatus.Posted,
        entryCount: postedCount,
        entryNumbers,
        documentNumbers,
        ...(entryId === undefined ? {} : { entryId }),
      },
    };
  }

  /**
   * QT-82 g: another file can pay its employees from here on, those whose entry was reversed too: with
   * its import cancelled, a reversed entry never comes back to the books. In SQL, as nobody who has
   * one of the entries open is to be told it changed.
   */
  async cancel(
    tx: TTx,
    { companyId, actorId, at }: IPayrollImportActor,
    { id, reason, cancelledEntryCount }: ICancelledImport,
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
    await tx.$executeRaw`
      UPDATE "journal_entries" SET "payrollMonth" = NULL
      WHERE "companyId" = ${companyId} AND "payrollImportId" = ${id}`;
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

  /** Data-design 3.15: an entry of the import, held by `holdOf`, was cancelled for `reason`. */
  async followCancellation(
    tx: TTx,
    actor: IPayrollImportActor,
    { id, reason }: { id: string; reason: string },
  ): Promise<IAuditEntry[]> {
    const held = await this.find(tx, actor.companyId, id);
    return held !== null && (await this.isUndone(tx, actor.companyId, held))
      ? [await this.cancel(tx, actor, { id, reason, cancelledEntryCount: 1 })]
      : [];
  }

  /**
   * A draft of the import was deleted on its own: whoever read the import before no longer knows it.
   * `held` since before the draft was deleted.
   */
  async followDeletion(
    tx: TTx,
    actor: IPayrollImportActor,
    held: ILockedPayrollImport,
  ): Promise<IAuditEntry[]> {
    const { companyId } = actor;
    const { id } = held;
    if (await this.isUndone(tx, companyId, held)) {
      return [await this.cancel(tx, actor, { id, reason: null, cancelledEntryCount: 0 })];
    }
    await tx.payrollImport.updateMany({
      where: { id, companyId },
      data: { version: { increment: 1 } },
    });
    return [];
  }

  private async isUndone(
    tx: TTx,
    companyId: string,
    { id, status }: ILockedPayrollImport,
  ): Promise<boolean> {
    return (
      status === EPayrollImportStatus.Posted &&
      isImportUndone(await countImportEntries(tx, { companyId, payrollImportId: id }))
    );
  }
}
