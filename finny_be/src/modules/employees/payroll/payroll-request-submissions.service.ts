import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyStatus,
  EEmployeeWarning,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  ISubmittedPayrollRequest,
  normalizePersonalNumber,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../../common/crypto/pii-cipher.service';
import { PiiHashService } from '../../../common/crypto/pii-hash.service';
import { AppException } from '../../../common/exceptions/app.exception';
import { fieldsRejected } from '../../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { isForeignKeyViolation } from '../../../database/prisma-errors';
import { PrismaService } from '../../../database/prisma.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { EmployeeAccessService } from '../employee-access.service';
import { isRequestAlreadyPending } from '../employee.errors';
import { BankDocumentsService } from './bank-documents.service';
import { findApproverHolders, findOwnerIds } from './payroll-request-store';
import {
  checkPayrollRequestFields,
  chooseApprover,
  IApproverChoice,
  ICurrentPayrollAccount,
  IPayrollRequestFields,
} from './payroll-request.rules';

const conflict = (code: EApiErrorCode, message: string, mentions: string[] = []): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, { mentions });

/** A request as the form sends it, the record named. */
export interface IPayrollRequestDraft extends IPayrollRequestFields {
  employeeId: string;
  acknowledged: readonly string[];
}

/** What a request is written from: the record as it stands, read in the same transaction. */
interface IRecordForRequest {
  id: string;
  code: string;
  companyId: string;
  userId: string | null;
  citizenIdHash: string | null;
  bankId: string | null;
  bankAccountNo: string | null;
  bankAccountHolder: string | null;
}

const RECORD_SELECT = {
  id: true,
  code: true,
  companyId: true,
  userId: true,
  citizenIdHash: true,
  bankId: true,
  bankAccountNo: true,
  bankAccountHolder: true,
} as const satisfies Prisma.EmployeeSelect;

/**
 * Sending a payroll account request (FIN-01 UC 4.8, sequence diagram 9, Đ1a to Đ2h) and taking it
 * back (step 3, Đ3a). Nobody changes a payroll account directly: every change waits for another
 * person to approve it (QT-44.2).
 */
@Injectable()
export class PayrollRequestSubmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
    private readonly hasher: PiiHashService,
    private readonly documents: BankDocumentsService,
    private readonly auditLog: AuditLogService,
    private readonly access: EmployeeAccessService,
  ) {}

  /** Steps 1, 2 of sending, for a record of the working company. The password was checked. */
  async submit(
    user: IAuthUser,
    companyId: string,
    draft: IPayrollRequestDraft,
    audit: IAuditContext,
  ): Promise<ISubmittedPayrollRequest> {
    await this.access.assertInCompany(
      companyId,
      draft.employeeId,
      audit,
      `/employees/${draft.employeeId}/payroll-requests`,
    );
    try {
      return await this.prisma.serializable(async (tx) => {
        const record = await tx.employee.findFirst({
          where: { id: draft.employeeId, companyId },
          select: RECORD_SELECT,
        });
        if (!record) {
          throw new AppException(HttpStatus.NOT_FOUND, EApiErrorCode.NotFound, 'Not found');
        }
        const pending = await tx.payrollAccountRequest.count({
          where: { employeeId: record.id, status: EPayrollRequestStatus.Pending },
        });
        if (pending > 0) {
          throw conflict(EApiErrorCode.PayrollRequestPending, 'A request already waits');
        }
        return this.writeRequest(tx, user, record, draft, audit);
      });
    } catch (error) {
      // Đ2e: a request for the record committed first; the index keeps only one waiting.
      if (isRequestAlreadyPending(error)) {
        throw conflict(EApiErrorCode.PayrollRequestPending, 'A request already waits');
      }
      // E22: the record was deleted after it was read.
      if (isForeignKeyViolation(error, 'employeeId')) {
        throw new AppException(HttpStatus.NOT_FOUND, EApiErrorCode.NotFound, 'Not found');
      }
      throw error;
    }
  }

  /**
   * The request a new record starts with (UC 4.8 step 4), written in the transaction that creates
   * the record. Its three fields stay empty until the request is approved.
   */
  async submitForNewRecord(
    tx: Prisma.TransactionClient,
    user: IAuthUser,
    employeeId: string,
    draft: Omit<IPayrollRequestDraft, 'employeeId'>,
    audit: IAuditContext,
  ): Promise<ISubmittedPayrollRequest> {
    const record = await tx.employee.findUniqueOrThrow({
      where: { id: employeeId },
      select: RECORD_SELECT,
    });
    return this.writeRequest(tx, user, record, { ...draft, employeeId }, audit, false);
  }

  /** Step 3: only the sender, while it waits (QT-44.6 c); a closed one answers Đ3a. */
  async withdraw(
    user: IAuthUser,
    companyId: string,
    requestId: string,
    audit: IAuditContext,
  ): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      const request = await tx.payrollAccountRequest.findFirst({
        where: { id: requestId, employee: { companyId } },
        select: { id: true, status: true, submittedById: true, employeeId: true },
      });
      if (!request || request.submittedById !== user.id) {
        throw new AppException(HttpStatus.FORBIDDEN, EApiErrorCode.PermissionDenied, 'Not yours');
      }
      const withdrawnAt = new Date();
      const { count } = await tx.payrollAccountRequest.updateMany({
        where: { id: requestId, status: EPayrollRequestStatus.Pending },
        data: { status: EPayrollRequestStatus.Withdrawn, withdrawnAt },
      });
      if (count === 0) {
        throw conflict(EApiErrorCode.PayrollRequestClosed, 'The request no longer waits');
      }
      await this.auditLog.record(tx, audit, {
        action: EAuditAction.Update,
        objectType: EAuditObjectType.PayrollAccountRequest,
        module: EAuditModule.Fin01Hr,
        objectId: requestId,
        companyId,
        before: { status: EPayrollRequestStatus.Pending },
        after: { status: EPayrollRequestStatus.Withdrawn, employeeId: request.employeeId },
      });
    });
  }

  private async writeRequest(
    tx: Prisma.TransactionClient,
    user: IAuthUser,
    record: IRecordForRequest,
    draft: IPayrollRequestDraft,
    audit: IAuditContext,
    isReasonRequired = true,
  ): Promise<ISubmittedPayrollRequest> {
    const current = this.currentAccountOf(record);
    const errors = checkPayrollRequestFields(draft, current, { isReasonRequired });
    if (errors.length > 0) {
      throw fieldsRejected(errors);
    }
    const isRemoval = draft.kind === EPayrollRequestKind.Remove;
    const accountNo = isRemoval ? null : normalizePersonalNumber(draft.accountNo ?? '');
    const accountNoHash = this.hasher.hashOrNull(accountNo);
    if (accountNoHash !== null) {
      await this.warnAboutDuplicates(tx, record, accountNoHash, draft.acknowledged);
    }
    const document = await this.documents.findAttachable(
      tx,
      draft.documentId ?? '',
      user.id,
      'documentId',
    );
    const approver = await this.chooseApprover(tx, record, user.id);
    const created = await tx.payrollAccountRequest.create({
      data: {
        employeeId: record.id,
        kind: draft.kind,
        oldBankId: record.bankId,
        oldAccountNo: record.bankAccountNo,
        oldHolder: record.bankAccountHolder,
        newBankId: isRemoval ? null : draft.bankId,
        newAccountNo: accountNo === null ? null : this.cipher.encrypt(accountNo),
        newAccountNoHash: accountNoHash,
        newHolder: isRemoval ? null : (draft.holder?.trim() ?? null),
        reason: draft.reason.trim() || null,
        documentId: document.id,
        approverRole: approver.role,
        approverCompanyId: approver.companyId,
        submittedById: user.id,
      },
      select: { id: true, submittedAt: true, submittedBy: { select: { name: true } } },
    });
    await this.auditLog.record(tx, audit, {
      action: EAuditAction.Create,
      objectType: EAuditObjectType.PayrollAccountRequest,
      module: EAuditModule.Fin01Hr,
      objectId: created.id,
      companyId: record.companyId,
      after: {
        employeeId: record.id,
        kind: draft.kind,
        newBankId: isRemoval ? null : draft.bankId,
        newAccountNo: accountNo,
        newHolder: isRemoval ? null : (draft.holder?.trim() ?? null),
        reason: draft.reason.trim() || null,
        documentName: document.fileName,
        approverRole: approver.role,
        approverCompanyId: approver.companyId,
        isApproverFallback: approver.isFallback,
        acknowledged: [...draft.acknowledged],
        status: EPayrollRequestStatus.Pending,
      },
    });
    return {
      request: {
        id: created.id,
        kind: draft.kind,
        submittedAt: created.submittedAt.toISOString(),
        submittedBy: created.submittedBy.name,
        approverRole: approver.role,
      },
      isApproverFallback: approver.isFallback,
    };
  }

  private currentAccountOf(record: IRecordForRequest): ICurrentPayrollAccount | null {
    return record.bankId !== null && record.bankAccountNo !== null
      ? {
          bankId: record.bankId,
          accountNo: this.cipher.decrypt(record.bankAccountNo),
          holder: record.bankAccountHolder ?? '',
        }
      : null;
  }

  /**
   * 5j, Đ2f, Đ2g (QT-44.7b a): the number is another record's payroll account, or waits for one,
   * and that record has another citizen id. Asked once; never blocks.
   */
  private async warnAboutDuplicates(
    tx: Prisma.TransactionClient,
    record: IRecordForRequest,
    accountNoHash: string,
    acknowledged: readonly string[],
  ): Promise<void> {
    const other: Prisma.EmployeeWhereInput = {
      id: { not: record.id },
      ...(record.citizenIdHash
        ? { OR: [{ citizenIdHash: null }, { citizenIdHash: { not: record.citizenIdHash } }] }
        : {}),
    };
    if (!acknowledged.includes(EEmployeeWarning.PayrollAccountInUse)) {
      const inUse = await tx.employee.findFirst({
        where: { ...other, bankAccountNoHash: accountNoHash },
        select: { code: true },
      });
      if (inUse) {
        throw conflict(EApiErrorCode.PayrollAccountInUse, 'The account pays another record', [
          inUse.code,
        ]);
      }
    }
    if (!acknowledged.includes(EEmployeeWarning.PayrollAccountPending)) {
      const waiting = await tx.payrollAccountRequest.findFirst({
        where: {
          status: EPayrollRequestStatus.Pending,
          newAccountNoHash: accountNoHash,
          employee: other,
        },
        select: { employee: { select: { code: true } } },
      });
      if (waiting) {
        throw conflict(
          EApiErrorCode.PayrollAccountPending,
          'The account waits for another record',
          [waiting.employee.code],
        );
      }
    }
  }

  /** Bảng 3.2, QT-44.4, QT-44.5: who decides, read now and fixed for good. */
  private async chooseApprover(
    tx: Prisma.TransactionClient,
    record: IRecordForRequest,
    senderId: string,
  ): Promise<IApproverChoice> {
    const [companies, holders, ownerIds] = await Promise.all([
      tx.company.findMany({
        where: { status: ECompanyStatus.Active },
        select: { id: true, code: true, parentCompanyId: true },
      }),
      findApproverHolders(tx),
      findOwnerIds(tx, record),
    ]);
    return chooseApprover({
      recordCompanyId: record.companyId,
      senderId,
      ownerIds,
      companies: companies.map(({ id, code, parentCompanyId }) => ({
        id,
        code,
        isRoot: parentCompanyId === null,
      })),
      holders,
    });
  }
}
