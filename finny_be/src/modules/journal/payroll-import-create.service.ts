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
import { fromDateColumn } from '../../database/date-column';
import { isUniqueViolation, uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { readUploadedFileName } from '../files/upload-too-large.interceptor';
import { composeCatchUpRange } from './accounting-overview.rules';
import { JournalDraftSaveService } from './journal-draft-save.service';
import { journalEntryErrors } from './journal-entry.errors';
import { LedgerCatalogService } from './ledger-catalog.service';
import { LEDGER_BATCH_TIMEOUT_MS } from './ledger-write.service';
import {
  PayrollImportAccountsService,
  TChosenPayrollAccounts,
} from './payroll-import-accounts.service';
import { PayrollImportCheckService } from './payroll-import-check.service';
import { TPayrollAccounts } from './payroll-import-entry.rules';
import { IPayrollSheetRow } from './payroll-import-file.rules';
import { IPayrollFile, PayrollImportFileService } from './payroll-import-file.service';
import { IPayrollImportRequest, PayrollImportReadsService } from './payroll-import-reads.service';
import {
  assertPeriodOpen,
  EmployeePaidMeanwhileError,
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

/** What is saved, but for the rows, checked each time a save is tried. */
type TUncheckedPlan = Omit<IPayrollImportPlan, 'content'>;

/** Each try but the first follows another file of the month, saved meanwhile. */
const MAX_ATTEMPTS = 3;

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
    const rows = await this.files.readSent(form.file);
    const file = await this.files.keep({ uploadedById: actorId, companyId }, form.file);
    const plan = { salaryMonth, periodId, accounts, file, requestKey };
    return this.reads.readView(user, await this.saveOnce(audit, actor, plan, rows));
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

  /** The file goes when no import is made of it, or the same request sent at once made it first. */
  private async saveOnce(
    audit: IAuditContext,
    actor: IPayrollImportActor,
    plan: TUncheckedPlan,
    rows: readonly IPayrollSheetRow[],
  ): Promise<string> {
    let importId: string | null = null;
    try {
      importId = await this.checkAndSave(audit, actor, plan, rows);
      return importId;
    } catch (error) {
      const made = isUniqueViolation(error) ? await this.findMade(actor, plan.requestKey) : null;
      if (made === null) throw error;
      return made;
    } finally {
      if (importId === null) {
        await this.files.discard(plan.file);
      }
    }
  }

  /**
   * Someone may pay an employee of the file for the month between the check and the save (2i), by
   * another file or by "Lập lại bút toán đúng": the save finds it, or the unique index does, and the
   * rows are checked again, which leaves that employee out. Books that change under every try are
   * told as busy.
   */
  private async checkAndSave(
    audit: IAuditContext,
    actor: IPayrollImportActor,
    plan: TUncheckedPlan,
    rows: readonly IPayrollSheetRow[],
  ): Promise<string> {
    for (let attempt = 1; ; attempt += 1) {
      const content = await this.check.check(actor.companyId, plan.salaryMonth, rows);
      try {
        return await this.drafts.inTransaction(
          audit,
          (tx) => this.saves.save(tx, actor, { ...plan, content }),
          { timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
        );
      } catch (error) {
        const isPaidMeanwhile =
          error instanceof EmployeePaidMeanwhileError ||
          uniqueViolationFields(error).includes('payrollMonth');
        if (!isPaidMeanwhile) throw error;
        if (attempt === MAX_ATTEMPTS) throw journalEntryErrors.ledgerBusy();
      }
    }
  }
}
