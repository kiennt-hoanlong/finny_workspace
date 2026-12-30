import { createHash, randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPayrollImportStatus,
  EStoredFilePurpose,
  IPayrollImport,
  PAYROLL_IMPORT_FILE_FIELD,
} from '@finny/shared';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { firstOfMonth, lastOfMonth } from '../../common/rules/calendar';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { readUploadedFileName } from '../files/upload-too-large.interceptor';
import { composeCatchUpRange } from './accounting-overview.rules';
import { XLSX_CONTENT_TYPE } from './excel-response';
import { CATCH_UP_DOCUMENT_TYPE_CODE } from './journal-batch.rules';
import { JournalDraftSaveService } from './journal-draft-save.service';
import { journalEntryErrors } from './journal-entry.errors';
import { PAYROLL_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';
import { IPostingPeriod, LedgerCatalogService } from './ledger-catalog.service';
import { LEDGER_BATCH_TIMEOUT_MS } from './ledger-write.service';
import { IPayrollFileContent, PayrollImportCheckService } from './payroll-import-check.service';
import { composePayrollDescription, composePayrollEntry } from './payroll-import-entry.rules';
import { IPayrollImportRequest, PayrollImportReadsService } from './payroll-import-reads.service';
import { IPayrollImportActor } from './payroll-import-state.service';
import { payrollImportErrors } from './payroll-import.errors';

type TTx = Prisma.TransactionClient;

export interface IPayrollUpload {
  /** `YYYY-MM`. */
  salaryMonth: string;
  file: IUploadedFile | undefined;
  idempotencyKey: string | null;
}

interface IKeptFile {
  id: string;
  storageKey: string;
  fileName: string;
}

/** Everything the save writes, worked out before its transaction. */
interface IPayrollImportPlan {
  salaryMonth: string;
  period: IPostingPeriod;
  content: IPayrollFileContent;
  file: IKeptFile;
  idempotencyKey: string | null;
}

/** Route 8.3 (UC 4.16 steps 1 to 3): a payroll file becomes an import and a draft per employee. */
@Injectable()
export class PayrollImportCreateService {
  private readonly logger = new Logger(PayrollImportCreateService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly check: PayrollImportCheckService,
    private readonly catalog: LedgerCatalogService,
    private readonly drafts: JournalDraftSaveService,
    private readonly reads: PayrollImportReadsService,
    private readonly storage: FileStorageService,
  ) {}

  async create(
    { user, audit }: IPayrollImportRequest,
    { salaryMonth, file, idempotencyKey }: IPayrollUpload,
  ): Promise<IPayrollImport> {
    const actor: IPayrollImportActor = {
      companyId: workingCompanyOf(user),
      actorId: user.id,
      at: new Date(),
    };
    const { companyId } = actor;
    const madeBefore = await this.findMade(actor, idempotencyKey);
    if (madeBefore !== null) {
      return this.reads.readView(user, madeBefore);
    }
    const period = await this.findMonthPeriod(companyId, salaryMonth);
    const inForce = await this.findInForce(actor, salaryMonth, idempotencyKey);
    if (inForce !== null) {
      return this.reads.readView(user, inForce);
    }
    if (file === undefined) {
      throw fieldsRejected([fieldError(PAYROLL_IMPORT_FILE_FIELD, EApiErrorCode.FieldRequired)]);
    }
    const content = await this.check.read(companyId, salaryMonth, file.buffer);
    const kept = await this.keepFile(actor, file);
    let importId: string | null = null;
    try {
      importId = await this.drafts.inTransaction(
        audit,
        (tx) => this.save(tx, actor, { salaryMonth, period, content, file: kept, idempotencyKey }),
        { timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Someone imported the month meanwhile, or this very request was sent twice at once.
      const sameRequest = await this.findInForce(actor, salaryMonth, idempotencyKey);
      if (sameRequest === null) throw error;
      return await this.reads.readView(user, sameRequest);
    } finally {
      if (importId === null) {
        await this.discard(kept);
      }
    }
    return this.reads.readView(user, importId);
  }

  private async findMade(
    { companyId, actorId }: IPayrollImportActor,
    idempotencyKey: string | null,
  ): Promise<string | null> {
    if (idempotencyKey === null) {
      return null;
    }
    const made = await this.prisma.payrollImport.findUnique({
      where: {
        companyId_createdById_idempotencyKey: { companyId, createdById: actorId, idempotencyKey },
      },
      select: { id: true },
    });
    return made?.id ?? null;
  }

  /** 1b and 2h: the month is one to catch up on, and the period of its last day is open. */
  private async findMonthPeriod(companyId: string, salaryMonth: string): Promise<IPostingPeriod> {
    const { firstPeriodStart } = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { firstPeriodStart: true },
    });
    const range = composeCatchUpRange(
      firstPeriodStart === null ? null : fromDateColumn(firstPeriodStart),
    );
    const lastDay = lastOfMonth(firstOfMonth(salaryMonth));
    if (range === null || lastDay < range.from || lastDay > range.to) {
      throw payrollImportErrors.monthOutOfRange(range);
    }
    const { period } = await this.catalog.findPeriodByDate(this.prisma, companyId, lastDay);
    if (period === null) {
      throw payrollImportErrors.monthOutOfRange(range);
    }
    this.assertOpen(period);
    return period;
  }

  private assertOpen({ isOpen, startDate }: IPostingPeriod): void {
    if (!isOpen) {
      throw journalEntryErrors.periodLocked(startDate.slice(0, 7));
    }
  }

  /**
   * 2i: refuses a month that has an import in force, unless this very request made it: sent twice at
   * once, the second one is answered the import of the first. The unique index of the table holds to
   * it; this says which import has the month.
   */
  private async findInForce(
    { companyId, actorId }: IPayrollImportActor,
    salaryMonth: string,
    idempotencyKey: string | null,
  ): Promise<string | null> {
    const inForce = await this.prisma.payrollImport.findFirst({
      where: {
        companyId,
        salaryMonth: toDateColumn(firstOfMonth(salaryMonth)),
        status: { in: [EPayrollImportStatus.Draft, EPayrollImportStatus.Posted] },
      },
      select: { id: true, createdById: true, idempotencyKey: true },
    });
    if (inForce === null) {
      return null;
    }
    const isSameRequest =
      idempotencyKey !== null &&
      inForce.idempotencyKey === idempotencyKey &&
      inForce.createdById === actorId;
    if (!isSameRequest) {
      throw payrollImportErrors.monthTaken(inForce.id);
    }
    return inForce.id;
  }

  /** The file is kept without `attachedAt`: if this process dies here, the 02:00 job removes it. */
  private async keepFile(
    { companyId, actorId }: IPayrollImportActor,
    file: IUploadedFile,
  ): Promise<IKeptFile> {
    const storageKey = await this.storage.save(file.buffer, EStoredFilePurpose.PayrollImport);
    try {
      return await this.prisma.storedFile.create({
        data: {
          storageKey,
          fileName: readUploadedFileName(file.originalname),
          contentType: XLSX_CONTENT_TYPE,
          sizeBytes: file.size,
          uploadedById: actorId,
          companyId,
          purpose: EStoredFilePurpose.PayrollImport,
          contentHash: createHash('sha256').update(file.buffer).digest('hex'),
        },
        select: { id: true, storageKey: true, fileName: true },
      });
    } catch (error) {
      // The bytes without their row would never be found again, nor removed.
      await this.storage.remove(storageKey);
      throw error;
    }
  }

  /** Only a file no import holds: the answer of a commit can be lost on its way back. */
  private async discard({ id, storageKey }: IKeptFile): Promise<void> {
    try {
      const removed = await this.prisma.storedFile.deleteMany({ where: { id, attachedAt: null } });
      if (removed.count > 0) {
        await this.storage.remove(storageKey);
      }
    } catch (error) {
      this.logger.warn(
        `File ${id} of a payroll import not made is left behind: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /** Data-design 5.8: the period held open, then the import, its drafts and their lines. */
  private async save(tx: TTx, actor: IPayrollImportActor, plan: IPayrollImportPlan) {
    const { companyId, actorId, at } = actor;
    const { salaryMonth, content, file, idempotencyKey } = plan;
    const [period] = await this.catalog.lockPeriods(tx, companyId, [plan.period.id]);
    if (period === undefined) {
      throw new Error(`The period ${plan.period.id} is not of its company`);
    }
    this.assertOpen(period);
    await tx.storedFile.update({ where: { id: file.id }, data: { attachedAt: at } });
    const { id } = await tx.payrollImport.create({
      data: {
        companyId,
        salaryMonth: toDateColumn(firstOfMonth(salaryMonth)),
        status: EPayrollImportStatus.Draft,
        storedFileId: file.id,
        rowCount: content.rowCount,
        employeeCount: content.taken.length,
        columnTotals: content.columnTotals,
        skippedCount: content.skipped.length,
        skippedRows: content.skipped.map((row) => ({ ...row })),
        idempotencyKey,
        createdById: actorId,
        createdAt: at,
      },
      select: { id: true },
    });
    await this.createDrafts(tx, actor, { ...plan, period }, id);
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
            employeeCount: content.taken.length,
            skippedCount: content.skipped.length,
          },
        },
      ],
    };
  }

  /**
   * QT-82 e: one draft per employee, dated the last day of the month. The document type and the
   * expense item are looked up by code; without one the draft says what is missing when it is
   * posted. Its document has no number yet: the posting gives it (M-01).
   */
  private async createDrafts(
    tx: TTx,
    { companyId, actorId, at }: IPayrollImportActor,
    { salaryMonth, period, content }: IPayrollImportPlan,
    payrollImportId: string,
  ): Promise<void> {
    const [documentType, expenseItem] = await Promise.all([
      tx.voucherType.findUnique({
        where: { code: CATCH_UP_DOCUMENT_TYPE_CODE },
        select: { id: true },
      }),
      tx.expenseItem.findUnique({
        where: { code: PAYROLL_EXPENSE_ITEM_CODE },
        select: { id: true },
      }),
    ]);
    const postingDate = toDateColumn(lastOfMonth(firstOfMonth(salaryMonth)));
    const targets = {
      accounts: content.accounts,
      expenseItemId: expenseItem?.id ?? null,
    };
    const drafts = content.taken.map((row) => ({
      id: randomUUID(),
      employee: row.employee,
      ...composePayrollEntry(row, targets),
    }));
    await tx.journalEntry.createMany({
      data: drafts.map(({ id, employee, totalAmount }) => ({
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
        description: composePayrollDescription(salaryMonth, employee.code),
        inputMode: EJournalEntryInputMode.Line,
        totalAmount,
        payrollImportId,
        payrollEmployeeId: employee.id,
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
}
