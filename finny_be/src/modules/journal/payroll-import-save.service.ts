import { randomUUID } from 'node:crypto';
import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPayrollImportStatus,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { firstOfMonth, lastOfMonth } from '../../common/rules/calendar';
import { toDateColumn } from '../../database/date-column';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { CATCH_UP_DOCUMENT_TYPE_CODE } from './journal-batch.rules';
import { journalEntryErrors } from './journal-entry.errors';
import { PAYROLL_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';
import { IPostingPeriod, LedgerCatalogService } from './ledger-catalog.service';
import { IPayrollFileContent } from './payroll-import-check.service';
import {
  composePayrollDescription,
  composePayrollEntry,
  IPayrollEntryLine,
  TPayrollAccounts,
} from './payroll-import-entry.rules';
import { IKeptPayrollFile } from './payroll-import-file.service';
import { PayrollImportPaidService } from './payroll-import-paid.service';
import { countSkippedEmployees, IPayrollTakenRow } from './payroll-import-row.rules';
import { IPayrollImportActor } from './payroll-import-state.service';

type TTx = Prisma.TransactionClient;

/** Everything the save writes, worked out before its transaction. */
export interface IPayrollImportPlan {
  /** `YYYY-MM`. */
  salaryMonth: string;
  periodId: string;
  accounts: TPayrollAccounts;
  content: IPayrollFileContent;
  file: IKeptPayrollFile;
  /** What the same request sent again is known by; `null` without a key. */
  requestKey: string | null;
}

interface IPlannedDraft {
  id: string;
  row: IPayrollTakenRow;
  totalAmount: Prisma.Decimal;
  lines: (IPayrollEntryLine & { id: string })[];
  expenseLineNos: number[];
}

/** 2h. */
export const assertPeriodOpen = ({ isOpen, startDate }: IPostingPeriod): void => {
  if (!isOpen) {
    throw journalEntryErrors.periodLocked(startDate.slice(0, 7));
  }
};

/** Somebody the file pays got paid for the month since its rows were checked: they are read again. */
export class EmployeePaidMeanwhileError extends Error {}

/**
 * What an import writes (data-design 5.8), inside the transaction of `PayrollImportCreateService`:
 * the period held open, then the import, a draft per employee taken in, and what the file says of
 * each row, those left out included.
 */
@Injectable()
export class PayrollImportSaveService {
  constructor(
    private readonly catalog: LedgerCatalogService,
    private readonly payments: PayrollImportPaidService,
  ) {}

  /** Answers the id of the import. */
  async save(
    tx: TTx,
    actor: IPayrollImportActor,
    plan: IPayrollImportPlan,
  ): Promise<{ result: string; auditEntries: IAuditEntry[] }> {
    const { companyId, actorId, at } = actor;
    const { salaryMonth, content, file, requestKey } = plan;
    const [period] = await this.catalog.lockPeriods(tx, companyId, [plan.periodId]);
    if (period === undefined) {
      throw new Error(`The period ${plan.periodId} is not of its company`);
    }
    assertPeriodOpen(period);
    // Now that the period is held: "Lập lại" waits for it before it pays somebody (`holdMonthOf`).
    const paid = await this.payments.find(companyId, salaryMonth, { db: tx });
    if (content.taken.some(({ employee }) => paid.has(employee.id))) {
      throw new EmployeePaidMeanwhileError();
    }
    await tx.storedFile.update({ where: { id: file.id }, data: { attachedAt: at } });
    const counts = {
      employeeCount: content.taken.length,
      skippedCount: countSkippedEmployees(content.skipped),
    };
    const { id } = await tx.payrollImport.create({
      data: {
        companyId,
        salaryMonth: toDateColumn(firstOfMonth(salaryMonth)),
        status: EPayrollImportStatus.Draft,
        storedFileId: file.id,
        rowCount: content.rowCount,
        ...counts,
        columnTotals: content.columnTotals,
        idempotencyKey: requestKey,
        createdById: actorId,
        createdAt: at,
      },
      select: { id: true },
    });
    const drafts = await this.planDrafts(tx, plan);
    await this.createDrafts(tx, actor, { salaryMonth, period, payrollImportId: id }, drafts);
    await this.keepRows(tx, id, content, drafts);
    return {
      result: id,
      auditEntries: [
        {
          action: EAuditAction.Create,
          objectType: EAuditObjectType.PayrollImport,
          module: EAuditModule.Fin13,
          objectId: id,
          companyId,
          after: {
            salaryMonth,
            status: EPayrollImportStatus.Draft,
            fileName: file.fileName,
            ...counts,
          },
        },
      ],
    };
  }

  /** The expense item is looked up by code, in use or not: its draft says so when it is posted. */
  private async planDrafts(
    tx: TTx,
    { accounts, content }: IPayrollImportPlan,
  ): Promise<IPlannedDraft[]> {
    const expenseItem = await tx.expenseItem.findUnique({
      where: { code: PAYROLL_EXPENSE_ITEM_CODE },
      select: { id: true },
    });
    const targets = { accounts, expenseItemId: expenseItem?.id ?? null };
    return content.taken.map((row) => {
      const { lines, ...entry } = composePayrollEntry(row, targets);
      return {
        id: randomUUID(),
        row,
        ...entry,
        lines: lines.map((line) => ({ id: randomUUID(), ...line })),
      };
    });
  }

  /**
   * QT-82 e: one draft per employee, dated the last day of the month. Without its document type the
   * draft says so when it is posted. Its document has no number yet: the posting gives it (M-01).
   *
   * The unique index refuses an employee someone else took in for the month meanwhile (2i). Two files
   * go through their employees in the same order, so that neither waits for the other in turn.
   */
  private async createDrafts(
    tx: TTx,
    { companyId, actorId, at }: IPayrollImportActor,
    target: { salaryMonth: string; period: IPostingPeriod; payrollImportId: string },
    drafts: readonly IPlannedDraft[],
  ): Promise<void> {
    const { salaryMonth, period, payrollImportId } = target;
    const documentType = await tx.voucherType.findUnique({
      where: { code: CATCH_UP_DOCUMENT_TYPE_CODE },
      select: { id: true },
    });
    const payrollMonth = toDateColumn(firstOfMonth(salaryMonth));
    const postingDate = toDateColumn(lastOfMonth(firstOfMonth(salaryMonth)));
    const description = composePayrollDescription(salaryMonth);
    const byEmployee = [...drafts].sort((one, other) =>
      one.row.employee.id < other.row.employee.id ? -1 : 1,
    );
    await tx.journalEntry.createMany({
      data: byEmployee.map(({ id, row, totalAmount }) => ({
        id,
        companyId,
        status: EJournalEntryStatus.Draft,
        kind: EJournalEntryKind.Normal,
        origin: EJournalEntryOrigin.PayrollImport,
        postingDate,
        documentDate: postingDate,
        fiscalYearId: period.fiscalYear.id,
        periodId: period.id,
        documentTypeId: documentType?.id ?? null,
        documentNumberSource: EDocumentNumberSource.Manual,
        description,
        inputMode: EJournalEntryInputMode.Line,
        totalAmount,
        payrollImportId,
        payrollEmployeeId: row.employee.id,
        payrollMonth,
        createdById: actorId,
        createdAt: at,
        updatedById: actorId,
      })),
    });
    await tx.journalEntryLine.createMany({
      data: drafts.flatMap(({ id, lines }) =>
        lines.map((line) => ({ ...line, journalEntryId: id, companyId, postingDate })),
      ),
    });
  }

  /** What the file says of each row, and a mark on each line made without its department. */
  private async keepRows(
    tx: TTx,
    payrollImportId: string,
    { skipped }: IPayrollFileContent,
    drafts: readonly IPlannedDraft[],
  ): Promise<void> {
    await tx.payrollImportRow.createMany({
      data: [
        ...drafts.map(({ id, row }) => ({
          payrollImportId,
          lineNo: row.lineNo,
          employeeCode: row.employee.code,
          journalEntryId: id,
          amounts: row.amounts,
        })),
        ...skipped.map(({ reasons, ...row }) => ({
          ...row,
          payrollImportId,
          amounts: Prisma.DbNull,
          skipReasons: reasons.map((reason) => ({ ...reason })),
        })),
      ],
    });
    await tx.payrollImportMark.createMany({
      data: drafts.flatMap(({ id, row: { mark }, lines, expenseLineNos }) =>
        mark === null
          ? []
          : lines
              .filter(({ lineNo }) => expenseLineNos.includes(lineNo))
              .map((line) => ({ journalEntryId: id, lineId: line.id, ...mark })),
      ),
    });
  }
}
