import {
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  EPayrollRequestStatus,
  IApproverStatus,
  IPayrollRequestRow,
  ISubmittedPayrollRequest,
  IUploadedStoredFile,
} from '@finny/shared';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { IAuditContext } from '../../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../../database/prisma.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { BankDocumentsService, IUploadedFile } from './bank-documents.service';
import { PayrollRequestReadsService } from './payroll-request-reads.service';
import {
  IPayrollRequestDraft,
  PayrollRequestSubmissionsService,
} from './payroll-request-submissions.service';

/** Where a refusal happened, for its audit line. */
interface IAttempt {
  audit: IAuditContext;
  path: string;
}

/**
 * The payroll account requests of "Hồ sơ của tôi" (FIN-01 UC 4.2, UC 4.8 sending steps 1 to 5):
 * every write acts on a record linked to the caller's own account and on nothing else (QT-44.2 a,
 * i). A record or a request of someone else answers as one that does not exist, so nothing of it
 * shows, and the attempt is logged as refused.
 */
@Injectable()
export class MyPayrollRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly documents: BankDocumentsService,
    private readonly submissions: PayrollRequestSubmissionsService,
    private readonly reads: PayrollRequestReadsService,
  ) {}

  /** Đ2h. Someone no record is linked to has no request to attach a document to (R65). */
  async upload(
    user: IAuthUser,
    file: IUploadedFile | undefined,
    attempt: IAttempt,
  ): Promise<IUploadedStoredFile> {
    const linked = await this.prisma.employee.count({ where: { userId: user.id } });
    if (linked === 0) {
      await this.auditLog.recordRejection(attempt.audit, {
        path: attempt.path,
        attempted: 'upload a bank document without an employee record',
        reason: EAuditRejectionReason.MissingPermission,
        module: EAuditModule.Fin01Hr,
        companyId: null,
      });
      throw new ForbiddenException('No employee record is linked to your account');
    }
    return this.documents.upload(user.id, file);
  }

  async check(user: IAuthUser, draft: IPayrollRequestDraft, attempt: IAttempt): Promise<void> {
    await this.assertOwnRecord(user.id, draft.employeeId, attempt);
    await this.submissions.check(user, draft);
  }

  async submit(
    user: IAuthUser,
    draft: IPayrollRequestDraft,
    attempt: IAttempt,
  ): Promise<ISubmittedPayrollRequest> {
    await this.assertOwnRecord(user.id, draft.employeeId, attempt);
    return this.submissions.submit(user, draft, attempt.audit);
  }

  async findForRecord(
    user: IAuthUser,
    employeeId: string,
    status: EPayrollRequestStatus | undefined,
    attempt: IAttempt,
  ): Promise<IPayrollRequestRow[]> {
    await this.assertOwnRecord(user.id, employeeId, attempt);
    return this.reads.findForOwnRecord(user, employeeId, status);
  }

  findApproverStatus(user: IAuthUser): Promise<IApproverStatus> {
    return this.reads.findApproverStatus(user.id);
  }

  /** QT-44.6 c: only the one who sent it. */
  async withdraw(user: IAuthUser, requestId: string, attempt: IAttempt): Promise<void> {
    const request = await this.prisma.payrollAccountRequest.findUnique({
      where: { id: requestId },
      select: { submittedById: true, employee: { select: { companyId: true, userId: true } } },
    });
    // Someone who resigned everywhere withdraws for their own record only (QT-43.4 e).
    const isTheirs =
      request?.submittedById === user.id &&
      (!user.hasResigned || request.employee.userId === user.id);
    if (!isTheirs) {
      if (request) {
        await this.auditLog.recordRejection(attempt.audit, {
          path: attempt.path,
          attempted: 'withdraw a payroll account request of someone else',
          reason: EAuditRejectionReason.MissingPermission,
          module: EAuditModule.Fin01Hr,
          objectType: EAuditObjectType.PayrollAccountRequest,
          objectId: requestId,
          companyId: request.employee.companyId,
        });
      }
      throw new NotFoundException('Payroll account request not found');
    }
    await this.submissions.withdraw(user, requestId, attempt.audit);
  }

  /** The refusal is logged here, outside the transaction that would write the request. */
  private async assertOwnRecord(
    userId: string,
    employeeId: string,
    { audit, path }: IAttempt,
  ): Promise<void> {
    const record = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: { userId: true, companyId: true },
    });
    if (record?.userId === userId) {
      return;
    }
    if (record) {
      await this.auditLog.recordRejection(audit, {
        path,
        attempted: 'reach the payroll account requests of a record of someone else',
        reason: EAuditRejectionReason.MissingPermission,
        module: EAuditModule.Fin01Hr,
        objectType: EAuditObjectType.Employee,
        objectId: employeeId,
        companyId: record.companyId,
      });
    }
    throw new NotFoundException('Employee record not found');
  }
}
