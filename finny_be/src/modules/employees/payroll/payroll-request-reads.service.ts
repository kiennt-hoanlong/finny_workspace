import {
  EApiErrorCode,
  ECompanyRole,
  ECompanyStatus,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  EDepartmentStatus,
  EPayrollRequestStatus,
  IApproverStatus,
  IPayrollApproval,
  IPayrollRequestFilter,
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
import { BankDocumentsService } from './bank-documents.service';
import {
  isOwnerLocked,
  PayrollRequestDecisionsService,
  REQUEST_SELECT,
  TRequestRow,
} from './payroll-request-decisions.service';
import {
  composeOtherPersonWhere,
  findConfirmerDirectory,
  findOwnerIds,
  MISSING_FILE_WHERE,
} from './payroll-request-store';
import {
  canOpenDocument,
  findOwnerHistoryStart,
  findRecentLinkChange,
  isMissingFile,
  resolveConfirmers,
} from './payroll-request.rules';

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
 * The requests of a record (step 5), the requests waiting for the caller ("Đề nghị chờ tôi
 * duyệt"), the confirmation dialog and the bank document. Opening the dialog and the document are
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

  /**
   * Step 5 (Bảng 3.8) on "Nhân viên": every request of a record of the working company, newest
   * first, numbers masked.
   */
  async findForRecord(
    user: IAuthUser,
    companyId: string,
    employeeId: string,
    filter: IPayrollRequestFilter,
  ): Promise<IPayrollRequestRow[]> {
    const found = await this.prisma.employee.count({ where: { id: employeeId, companyId } });
    if (found === 0) {
      throw new NotFoundException('Employee record not found');
    }
    return this.findRows(user, employeeId, filter);
  }

  /** Step 5 on "Hồ sơ của tôi": the requests of a record linked to the caller's own account. */
  async findForOwnRecord(
    user: IAuthUser,
    employeeId: string,
    filter: IPayrollRequestFilter,
  ): Promise<IPayrollRequestRow[]> {
    const found = await this.prisma.employee.count({
      where: { id: employeeId, userId: user.id },
    });
    if (found === 0) {
      throw new NotFoundException('Employee record not found');
    }
    return this.findRows(user, employeeId, filter);
  }

  private async findRows(
    user: IAuthUser,
    employeeId: string,
    { status, isMissingFile: isOnlyMissing }: IPayrollRequestFilter,
  ): Promise<IPayrollRequestRow[]> {
    const requests = await this.prisma.payrollAccountRequest.findMany({
      where: {
        employeeId,
        ...(status ? { status } : {}),
        ...(isOnlyMissing ? MISSING_FILE_WHERE : {}),
      },
      orderBy: { submittedAt: 'desc' },
      select: {
        ...REQUEST_SELECT,
        submittedAt: true,
        submittedBy: { select: { name: true } },
        newBank: { select: { id: true, code: true, shortName: true } },
        decidedBy: { select: { name: true } },
        decidedAt: true,
        rejectReason: true,
        document: { select: { fileName: true } },
      },
    });
    const rows: IPayrollRequestRow[] = [];
    for (const request of requests) {
      rows.push({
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
        canOpenDocument: request.document !== null && (await this.mayOpenDocument(user, request)),
        isMissingFile: isMissingFile(request),
      });
    }
    return rows;
  }

  /**
   * "Đề nghị chờ tôi duyệt" (QT-44.5 e, QT-44.7 f, QT-44.9 c): the waiting requests the caller may
   * decide now, at whatever company: as a holder of the fixed role, or as the substitute while
   * nobody holds it. Never one the caller sent or owns. Oldest first. A request of a record at an
   * inactive company waits here too, and says so (QT-16.2 b). Someone who holds no role anywhere
   * sees none (project owner, TASK-1317).
   */
  async findPendingForMe(user: IAuthUser): Promise<IPendingApprovalRow[]> {
    const roles = await this.prisma.userCompanyRole.count({ where: { userId: user.id } });
    if (roles === 0) {
      return [];
    }
    const [requests, directory] = await Promise.all([
      this.prisma.payrollAccountRequest.findMany({
        where: { status: EPayrollRequestStatus.Pending },
        orderBy: { submittedAt: 'asc' },
        select: {
          id: true,
          kind: true,
          submittedAt: true,
          submittedById: true,
          confirmerRole: true,
          approverCompanyId: true,
          documentId: true,
          submittedBy: { select: { name: true } },
          employee: {
            select: {
              id: true,
              code: true,
              fullName: true,
              companyId: true,
              userId: true,
              citizenIdHash: true,
              personalDataErasedAt: true,
              company: {
                select: { id: true, code: true, name: true, shortName: true, status: true },
              },
            },
          },
        },
      }),
      findConfirmerDirectory(this.prisma),
    ]);
    const today = calendarDateOf(new Date());
    const rows: IPendingApprovalRow[] = [];
    for (const request of requests) {
      const { userIds } = resolveConfirmers(
        { role: request.confirmerRole, companyId: request.approverCompanyId },
        {
          ...directory,
          recordCompanyId: request.employee.companyId,
          senderId: request.submittedById,
          ownerIds: await findOwnerIds(this.prisma, request.employee),
        },
      );
      if (userIds.includes(user.id)) {
        rows.push({
          id: request.id,
          kind: request.kind,
          company: {
            id: request.employee.company.id,
            code: request.employee.company.code,
            name: displayCompanyName(request.employee.company),
            isActive: request.employee.company.status === ECompanyStatus.Active,
          },
          employee: {
            id: request.employee.id,
            code: request.employee.code,
            name: request.employee.fullName,
          },
          submittedBy: request.submittedBy.name,
          submittedAt: request.submittedAt.toISOString(),
          daysWaiting: daysBetween(calendarDateOf(request.submittedAt), today),
          isMissingFile: isMissingFile(request),
        });
      }
    }
    return rows;
  }

  /**
   * 4.2 "Mô tả ngắn": whether the menu shows "Đề nghị chờ tôi duyệt": the user holds the chief
   * accountant or the director role at a company (partner code changes, payroll requests), or
   * heads a department in use that carries the mark "Là Bộ phận Nhân sự" and holds a role
   * somewhere. A page for nobody else: opened by its address, its list is empty.
   */
  async findApproverStatus(userId: string): Promise<IApproverStatus> {
    const [deciding, roles, headed] = await Promise.all([
      this.prisma.userCompanyRole.count({
        where: { userId, role: { in: [ECompanyRole.ChiefAccountant, ECompanyRole.Ceo] } },
      }),
      this.prisma.userCompanyRole.count({ where: { userId } }),
      this.prisma.department.count({
        where: { headUserId: userId, isHrDepartment: true, status: EDepartmentStatus.Active },
      }),
    ]);
    return { showsPendingApprovals: deciding > 0 || (roles > 0 && headed > 0) };
  }

  /** Steps 1, 2: only a valid confirmer (D1a); the new number in full, the opening logged. */
  async findApproval(user: IAuthUser, id: string, audit: IAuditContext): Promise<IPayrollApproval> {
    const request = await this.decisions.findRequest(id);
    await this.decisions.assertConfirmer(user, request, audit, `/payroll-requests/${id}`);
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
              ...composeOtherPersonWhere(request.employee),
              bankAccountNoHash: request.newAccountNoHash,
            },
            select: { code: true, company: { select: { name: true, shortName: true } } },
          });
    const senderEmailChangedAt = await this.findSenderEmailChange(
      request.submittedById,
      full.submittedAt,
    );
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
      isMissingFile: isMissingFile(request),
      inUseBy: inUse && { code: inUse.code, companyName: displayCompanyName(inUse.company) },
      linkChangedAt:
        findRecentLinkChange(request.employee.formerUserUnlinkedAt, new Date())?.toISOString() ??
        null,
      senderEmailChangedAt: senderEmailChangedAt?.toISOString() ?? null,
      isOwnerLocked: isOwnerLocked(request),
    };
  }

  /**
   * QT-44.7b e: when someone else last changed the email of the sender's account, in the 90 days
   * before the request was sent; `null` when nobody did.
   */
  private async findSenderEmailChange(senderId: string, submittedAt: Date): Promise<Date | null> {
    const change = await this.prisma.userEmailHistory.findFirst({
      where: {
        userId: senderId,
        changedById: { not: senderId },
        usedUntil: { gte: findOwnerHistoryStart(submittedAt), lte: submittedAt },
      },
      orderBy: { usedUntil: 'desc' },
      select: { usedUntil: true },
    });
    return change?.usedUntil ?? null;
  }

  /**
   * QT-44.2 g: the sender, the confirmer and HR of the record's company open the document; each
   * opening is logged. Anyone else is refused, and the refusal logged (R62).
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
    const may = await this.mayOpenDocument(user, request);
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

  /**
   * The three people of QT-44.2 g, for the route that opens a document and for the "Mở" of a row.
   * The confirmer is whoever may decide the request while it waits, then whoever decided it.
   * Someone who resigned everywhere opens what they sent for their own record, and no other: a role
   * or a department they still hold on paper opens nothing (QT-43.4 e).
   */
  private async mayOpenDocument(
    { id: userId, hasResigned }: IAuthUser,
    request: TRequestRow,
  ): Promise<boolean> {
    if (hasResigned) {
      return request.submittedById === userId && request.employee.userId === userId;
    }
    if (request.submittedById === userId || request.decidedById === userId) {
      return true;
    }
    const isHr =
      (await this.prisma.userCompanyRole.count({
        where: { userId, companyId: request.employee.companyId, role: ECompanyRole.Hr },
      })) > 0;
    const isWaiting = request.status === EPayrollRequestStatus.Pending;
    return canOpenDocument({
      isSender: false,
      isConfirmer:
        !isHr && isWaiting && (await this.decisions.isConfirmer(this.prisma, userId, request)),
      isHr,
    });
  }
}
