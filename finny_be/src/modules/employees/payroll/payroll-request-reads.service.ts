import {
  EApiErrorCode,
  ECompanyRole,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  EPayrollRequestStatus,
  IPayrollApproval,
  IPayrollRequestRow,
  IPendingApprovalRow,
  maskPersonalNumber,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { PiiCipherService } from '../../../common/crypto/pii-cipher.service';
import { AppException } from '../../../common/exceptions/app.exception';
import { IAuditContext } from '../../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { calendarDateOf, daysBetween } from '../../../common/rules/calendar';
import { displayCompanyName } from '../../../common/rules/company-name';
import { PrismaService } from '../../../database/prisma.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { ACTIVE_USER_WHERE } from '../../users/active-user';
import { BankDocumentsService } from './bank-documents.service';
import { PayrollRequestDecisionsService } from './payroll-request-decisions.service';
import { findOwnerIds } from './payroll-request-store';
import { canOpenDocument, isValidApprover } from './payroll-request.rules';

/** What reading a request leaves in the audit log: no change, a look at full numbers. */
const lookedAt = (
  request: { id: string; employee: { companyId: string } },
  what: Record<string, string>,
) => ({
  action: EAuditAction.Reveal,
  objectType: EAuditObjectType.PayrollAccountRequest,
  module: EAuditModule.Fin01Hr,
  objectId: request.id,
  companyId: request.employee.companyId,
  after: what,
});

/**
 * The requests of a record (step Đ5), the requests waiting for the caller ("Đề nghị chờ tôi
 * duyệt"), the approval dialog and the bank document. Opening the dialog and the document are
 * logged each time (QT-21a f, QT-44.2 g).
 */
@Injectable()
export class PayrollRequestReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
    private readonly decisions: PayrollRequestDecisionsService,
    private readonly documents: BankDocumentsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Đ5: every request of a record of the working company, newest first, numbers masked. */
  async findForRecord(
    companyId: string,
    employeeId: string,
    status: EPayrollRequestStatus | undefined,
  ): Promise<IPayrollRequestRow[]> {
    const found = await this.prisma.employee.count({ where: { id: employeeId, companyId } });
    if (found === 0) {
      throw new NotFoundException('Employee record not found');
    }
    const requests = await this.prisma.payrollAccountRequest.findMany({
      where: { employeeId, ...(status ? { status } : {}) },
      orderBy: { submittedAt: 'desc' },
      select: {
        id: true,
        kind: true,
        submittedAt: true,
        submittedBy: { select: { name: true } },
        newBank: { select: { id: true, code: true, shortName: true } },
        newAccountNo: true,
        status: true,
        decidedBy: { select: { name: true } },
        decidedAt: true,
        rejectReason: true,
        document: { select: { fileName: true } },
      },
    });
    return requests.map((request) => ({
      id: request.id,
      kind: request.kind,
      submittedAt: request.submittedAt.toISOString(),
      submittedBy: request.submittedBy.name,
      newBank: request.newBank && {
        id: request.newBank.id,
        code: request.newBank.code,
        name: request.newBank.shortName,
      },
      newAccountNo:
        request.newAccountNo === null
          ? null
          : maskPersonalNumber(this.cipher.decrypt(request.newAccountNo)),
      status: request.status,
      decidedBy: request.decidedBy?.name ?? null,
      decidedAt: request.decidedAt?.toISOString() ?? null,
      rejectReason: request.rejectReason,
      documentName: request.document?.fileName ?? null,
    }));
  }

  /**
   * "Đề nghị chờ tôi duyệt" (QT-44.5 e, QT-44.7 f): the waiting requests whose fixed role the
   * caller holds, active, at the fixed company, and which the caller neither sent nor owns. Oldest
   * first.
   */
  async findPendingForMe(user: IAuthUser): Promise<IPendingApprovalRow[]> {
    const held = await this.prisma.userCompanyRole.findMany({
      where: { userId: user.id, role: { in: [ECompanyRole.ChiefAccountant, ECompanyRole.Ceo] } },
      select: { companyId: true, role: true },
    });
    if (held.length === 0) {
      return [];
    }
    const requests = await this.prisma.payrollAccountRequest.findMany({
      where: {
        status: EPayrollRequestStatus.Pending,
        OR: held.map(({ companyId, role }) => ({
          approverCompanyId: companyId,
          approverRole: role,
        })),
      },
      orderBy: { submittedAt: 'asc' },
      select: {
        id: true,
        kind: true,
        submittedAt: true,
        submittedById: true,
        submittedBy: { select: { name: true } },
        employee: {
          select: {
            id: true,
            code: true,
            fullName: true,
            userId: true,
            citizenIdHash: true,
            company: { select: { id: true, code: true, name: true, shortName: true } },
          },
        },
      },
    });
    const isActive =
      (await this.prisma.user.count({ where: { id: user.id, ...ACTIVE_USER_WHERE } })) > 0;
    const today = calendarDateOf(new Date());
    const rows: IPendingApprovalRow[] = [];
    for (const request of requests) {
      const ownerIds = await findOwnerIds(this.prisma, request.employee);
      if (
        isActive &&
        isValidApprover(user.id, [user.id], { senderId: request.submittedById, ownerIds })
      ) {
        rows.push({
          id: request.id,
          kind: request.kind,
          company: {
            id: request.employee.company.id,
            code: request.employee.company.code,
            name: displayCompanyName(request.employee.company),
          },
          employee: {
            id: request.employee.id,
            code: request.employee.code,
            name: request.employee.fullName,
          },
          submittedBy: request.submittedBy.name,
          submittedAt: request.submittedAt.toISOString(),
          daysWaiting: daysBetween(calendarDateOf(request.submittedAt), today),
        });
      }
    }
    return rows;
  }

  /** D1, D2: only a valid approver (D1a); the new number in full, the opening logged. */
  async findApproval(user: IAuthUser, id: string, audit: IAuditContext): Promise<IPayrollApproval> {
    const request = await this.decisions.findRequest(id);
    await this.decisions.assertApprover(
      this.prisma,
      user,
      request,
      audit,
      `/payroll-requests/${id}`,
    );
    const full = await this.prisma.payrollAccountRequest.findUniqueOrThrow({
      where: { id },
      select: {
        reason: true,
        submittedAt: true,
        submittedBy: { select: { name: true } },
        oldBank: { select: { id: true, code: true, shortName: true } },
        newBank: { select: { id: true, code: true, shortName: true } },
        document: { select: { fileName: true } },
        employee: { select: { company: { select: { id: true, code: true } } } },
      },
    });
    const inUse =
      request.newAccountNoHash === null
        ? null
        : await this.prisma.employee.findFirst({
            where: {
              id: { not: request.employee.id },
              bankAccountNoHash: request.newAccountNoHash,
              ...(request.employee.citizenIdHash
                ? {
                    OR: [
                      { citizenIdHash: null },
                      { citizenIdHash: { not: request.employee.citizenIdHash } },
                    ],
                  }
                : {}),
            },
            select: { code: true },
          });
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, lookedAt(request, { opened: 'approval' })),
    );
    const decrypt = (stored: string): string => this.cipher.decrypt(stored);
    const bankOf = (bank: { id: string; code: string; shortName: string }) => ({
      id: bank.id,
      code: bank.code,
      name: bank.shortName,
    });
    return {
      id: request.id,
      kind: request.kind,
      status: request.status,
      company: {
        id: full.employee.company.id,
        code: full.employee.company.code,
        name: displayCompanyName(request.employee.company),
      },
      employee: {
        id: request.employee.id,
        code: request.employee.code,
        name: request.employee.fullName,
      },
      current:
        full.oldBank && request.oldAccountNo
          ? {
              bank: bankOf(full.oldBank),
              accountNo: maskPersonalNumber(decrypt(request.oldAccountNo)),
              holder: request.oldHolder ?? '',
            }
          : null,
      proposed:
        full.newBank && request.newAccountNo
          ? {
              bank: bankOf(full.newBank),
              accountNo: decrypt(request.newAccountNo),
              holder: request.newHolder ?? '',
            }
          : null,
      reason: full.reason,
      submittedBy: full.submittedBy.name,
      submittedAt: full.submittedAt.toISOString(),
      documentName: full.document?.fileName ?? '',
      inUseBy: inUse?.code ?? null,
    };
  }

  /**
   * QT-44.2 g: the sender, the approver, HR or the chief accountant of the record's company open
   * the document; each opening is logged. Anyone else is refused, and the refusal logged (R22).
   */
  async openDocument(
    user: IAuthUser,
    id: string,
    audit: IAuditContext,
  ): Promise<{ bytes: Buffer; fileName: string; contentType: string }> {
    const request = await this.decisions.findRequest(id);
    const full = await this.prisma.payrollAccountRequest.findUniqueOrThrow({
      where: { id },
      select: { documentId: true },
    });
    const roles = await this.prisma.userCompanyRole.findMany({
      where: { userId: user.id, companyId: request.employee.companyId },
      select: { role: true },
    });
    const isHrOrChiefAccountant = roles.some(
      ({ role }) => role === ECompanyRole.Hr || role === ECompanyRole.ChiefAccountant,
    );
    const isApprover = await this.decisions.isApprover(this.prisma, user.id, request);
    const may = canOpenDocument({
      isSender: request.submittedById === user.id,
      isApprover,
      isHrOrChiefAccountant,
    });
    if (!may || full.documentId === null) {
      await this.auditLog.recordRejection(audit, {
        path: `/payroll-requests/${id}/document`,
        attempted: 'open a bank document',
        reason: EAuditRejectionReason.MissingPermission,
        module: EAuditModule.Fin01Hr,
        objectType: EAuditObjectType.PayrollAccountRequest,
        objectId: id,
        companyId: request.employee.companyId,
      });
      throw new AppException(HttpStatus.FORBIDDEN, EApiErrorCode.PermissionDenied, 'Not yours');
    }
    const document = await this.documents.read(full.documentId);
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, lookedAt(request, { opened: 'document' })),
    );
    return document;
  }
}
