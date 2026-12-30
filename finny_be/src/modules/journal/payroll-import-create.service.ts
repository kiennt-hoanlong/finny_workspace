import { createHash } from 'node:crypto';
import {
  EApiErrorCode,
  EPayrollImportStatus,
  IPayrollImport,
  PAYROLL_IMPORT_ACCOUNTS,
  PAYROLL_IMPORT_FILE_FIELD,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { firstOfMonth, lastOfMonth } from '../../common/rules/calendar';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { readUploadedFileName } from '../files/upload-too-large.interceptor';
import { composeCatchUpRange } from './accounting-overview.rules';
import { JournalDraftSaveService } from './journal-draft-save.service';
import { LedgerCatalogService } from './ledger-catalog.service';
import { LEDGER_BATCH_TIMEOUT_MS } from './ledger-write.service';
import {
  PayrollImportAccountsService,
  TChosenPayrollAccounts,
} from './payroll-import-accounts.service';
import { PayrollImportCheckService } from './payroll-import-check.service';
import { TPayrollAccounts } from './payroll-import-entry.rules';
import { IPayrollFile, PayrollImportFileService } from './payroll-import-file.service';
import { IPayrollImportRequest, PayrollImportReadsService } from './payroll-import-reads.service';
import {
  assertPeriodOpen,
  IPayrollImportPlan,
  PayrollImportSaveService,
} from './payroll-import-save.service';
import { IPayrollImportActor } from './payroll-import-state.service';
import { payrollImportErrors } from './payroll-import.errors';

export interface IPayrollUpload {
  /** `YYYY-MM`. */
  salaryMonth: string;
  file: IUploadedFile | undefined;
  accounts: TChosenPayrollAccounts;
  idempotencyKey: string | null;
}

/** The form with nothing missing. */
interface IPayrollForm {
  salaryMonth: string;
  file: IPayrollFile;
  accounts: TPayrollAccounts;
}

/**
 * The key of the form with what it sends, hashed: the same press again is the same import, and
 * anything changed since makes another one, as the dialog it comes from is still open.
 */
const composeRequestKey = (
  idempotencyKey: string,
  { salaryMonth, file, accounts }: IPayrollForm,
): string =>
  createHash('sha256')
    .update(
      [
        idempotencyKey,
        salaryMonth,
        createHash('sha256').update(file.bytes).digest('hex'),
        ...PAYROLL_IMPORT_ACCOUNTS.map((box) => accounts[box].id),
      ].join('\n'),
    )
    .digest('hex');

/** Route 8.3 (UC 4.16 steps 1 to 3): a payroll file becomes an import and a draft per employee. */
@Injectable()
export class PayrollImportCreateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: PayrollImportAccountsService,
    private readonly files: PayrollImportFileService,
    private readonly check: PayrollImportCheckService,
    private readonly catalog: LedgerCatalogService,
    private readonly drafts: JournalDraftSaveService,
    private readonly saves: PayrollImportSaveService,
    private readonly reads: PayrollImportReadsService,
  ) {}

  async create(
    { user, audit }: IPayrollImportRequest,
    { idempotencyKey, ...upload }: IPayrollUpload,
  ): Promise<IPayrollImport> {
    const actor: IPayrollImportActor = {
      companyId: workingCompanyOf(user),
      actorId: user.id,
      at: new Date(),
    };
    const { companyId, actorId } = actor;
    const form = await this.readForm(companyId, upload);
    const requestKey = idempotencyKey === null ? null : composeRequestKey(idempotencyKey, form);
    const madeBefore = await this.findMade(actor, requestKey);
    if (madeBefore !== null) {
      return this.reads.readView(user, madeBefore);
    }
    const { salaryMonth, accounts } = form;
    const periodId = await this.findMonthPeriod(companyId, salaryMonth);
    await this.assertMonthFree(companyId, salaryMonth);
    const rows = await this.files.readSent(form.file);
    const content = await this.check.check(companyId, salaryMonth, rows);
    const file = await this.files.keep({ uploadedById: actorId, companyId }, form.file);
    const plan = { salaryMonth, periodId, accounts, content, file, requestKey };
    return this.reads.readView(user, await this.saveOnce(audit, actor, plan));
  }

  /** 1b, 1c: what the form lacks, all at once. */
  private async readForm(
    companyId: string,
    { salaryMonth, file, accounts: chosen }: Omit<IPayrollUpload, 'idempotencyKey'>,
  ): Promise<IPayrollForm> {
    const { accounts, errors } = await this.accounts.read(companyId, chosen);
    const fileName = file === undefined ? '' : readUploadedFileName(file.originalname);
    const isFileMissing = file === undefined || fileName.trim() === '';
    if (isFileMissing || accounts === null) {
      const missing = fieldError(PAYROLL_IMPORT_FILE_FIELD, EApiErrorCode.FieldRequired);
      throw fieldsRejected(isFileMissing ? [missing, ...errors] : errors);
    }
    return { salaryMonth, file: { fileName, bytes: file.buffer }, accounts };
  }

  /**
   * The import this very request has made, when its answer was lost on the way. Cancelled since, it
   * is not one to open: the form is to be started again.
   */
  private async findMade(
    { companyId, actorId }: IPayrollImportActor,
    requestKey: string | null,
  ): Promise<string | null> {
    if (requestKey === null) {
      return null;
    }
    const made = await this.prisma.payrollImport.findUnique({
      where: {
        companyId_createdById_idempotencyKey: {
          companyId,
          createdById: actorId,
          idempotencyKey: requestKey,
        },
      },
      select: { id: true, status: true },
    });
    if (made?.status === EPayrollImportStatus.Cancelled) {
      throw payrollImportErrors.stale();
    }
    return made?.id ?? null;
  }

  /** 1b and 2h: the month is one to catch up on, and the period of its last day is open. */
  private async findMonthPeriod(companyId: string, salaryMonth: string): Promise<string> {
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
      throw payrollImportErrors.monthWithoutPeriod(salaryMonth);
    }
    assertPeriodOpen(period);
    return period.id;
  }

  /**
   * 2i, for a whole month: one that has an import in force takes no other. One that took nobody in
   * holds no month. The unique index of the table holds to both; this says which import it is.
   */
  private async assertMonthFree(companyId: string, salaryMonth: string): Promise<void> {
    const inForce = await this.prisma.payrollImport.findFirst({
      where: {
        companyId,
        salaryMonth: toDateColumn(firstOfMonth(salaryMonth)),
        status: { in: [EPayrollImportStatus.Draft, EPayrollImportStatus.Posted] },
        employeeCount: { gt: 0 },
      },
      select: { id: true },
    });
    if (inForce !== null) {
      throw payrollImportErrors.monthTaken(inForce.id);
    }
  }

  /** The file goes when no import is made of it, or another request made the import first. */
  private async saveOnce(
    audit: IAuditContext,
    actor: IPayrollImportActor,
    plan: IPayrollImportPlan,
  ): Promise<string> {
    let importId: string | null = null;
    try {
      importId = await this.drafts.inTransaction(audit, (tx) => this.saves.save(tx, actor, plan), {
        timeoutMs: LEDGER_BATCH_TIMEOUT_MS,
      });
      return importId;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // This very request was sent twice at once, or someone imported the month meanwhile.
      const made = await this.findMade(actor, plan.requestKey);
      if (made === null) {
        await this.assertMonthFree(actor.companyId, plan.salaryMonth);
        throw error;
      }
      return made;
    } finally {
      if (importId === null) {
        await this.files.discard(plan.file);
      }
    }
  }
}
