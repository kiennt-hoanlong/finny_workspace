import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  ECompanyStatus,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  maskPersonalNumber,
  TPayrollApproverRole,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../../common/crypto/pii-cipher.service';
import { AppException } from '../../../common/exceptions/app.exception';
import { fieldError, fieldsRejected } from '../../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../../common/rules/company-name';
import { PrismaService } from '../../../database/prisma.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { ControlRecipientsService } from '../../notifications/control-recipients.service';
import { ENotificationKind } from '../../notifications/notification-kinds';
import { NotificationsService } from '../../notifications/notifications.service';
import { findApproverHolders, findOwnerIds } from './payroll-request-store';
import { isValidApprover } from './payroll-request.rules';

const conflict = (code: EApiErrorCode, message: string): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message);

const DAY_MS = 24 * 60 * 60 * 1000;
/** QT-44.8 b: the owner hears of a change at every address used in the last 90 days. */
const MAIL_HISTORY_DAYS = 90;

export const REQUEST_SELECT = {
  id: true,
  kind: true,
  status: true,
  approverRole: true,
  approverCompanyId: true,
  submittedById: true,
  oldBankId: true,
  oldAccountNo: true,
  oldHolder: true,
  newBankId: true,
  newAccountNo: true,
  newAccountNoHash: true,
  newHolder: true,
  newBank: { select: { shortName: true } },
  employee: {
    select: {
      id: true,
      code: true,
      fullName: true,
      companyId: true,
      userId: true,
      formerUserId: true,
      formerUserUnlinkedAt: true,
      citizenIdHash: true,
      bankId: true,
      bankAccountNo: true,
      bankAccountHolder: true,
      company: { select: { name: true, shortName: true, status: true } },
    },
  },
} as const satisfies Prisma.PayrollAccountRequestSelect;

export type TRequestRow = Prisma.PayrollAccountRequestGetPayload<{
  select: typeof REQUEST_SELECT;
}>;

/**
 * Deciding a payroll account request (FIN-01 UC 4.8, steps D1 to D4, sequence diagram 9). Only an
 * approver of the role fixed when it was sent decides, never its sender nor the record's owner; the
 * first decision closes it (QT-44.5, QT-44.7).
 */
@Injectable()
export class PayrollRequestDecisionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
  ) {}

  /** D1a: the caller may decide this request; anyone else is refused and the refusal logged. */
  async assertApprover(
    db: Prisma.TransactionClient | PrismaService,
    user: IAuthUser,
    request: TRequestRow,
    audit: IAuditContext,
    path: string,
  ): Promise<void> {
    if (!(await this.isApprover(db, user.id, request))) {
      await this.auditLog.recordRejection(audit, {
        path,
        attempted: 'decide a payroll account request',
        reason: EAuditRejectionReason.MissingPermission,
        module: EAuditModule.Fin01Hr,
        objectType: EAuditObjectType.PayrollAccountRequest,
        objectId: request.id,
        companyId: request.employee.companyId,
      });
      throw new AppException(HttpStatus.FORBIDDEN, EApiErrorCode.PermissionDenied, 'Not yours');
    }
  }

  async isApprover(
    db: Prisma.TransactionClient | PrismaService,
    userId: string,
    request: Pick<TRequestRow, 'approverRole' | 'approverCompanyId' | 'submittedById' | 'employee'>,
  ): Promise<boolean> {
    const holders = await findApproverHolders(db, {
      companyId: request.approverCompanyId,
      userId,
    });
    const active = holders[request.approverRole as TPayrollApproverRole][request.approverCompanyId];
    const ownerIds = await findOwnerIds(db, request.employee);
    return isValidApprover(userId, active ?? [], { senderId: request.submittedById, ownerIds });
  }

  async findRequest(id: string): Promise<TRequestRow> {
    const request = await this.prisma.payrollAccountRequest.findUnique({
      where: { id },
      select: REQUEST_SELECT,
    });
    if (!request) {
      throw new NotFoundException('Payroll account request not found');
    }
    return request;
  }

  /**
   * D3, D4: the password was checked. D3b, D3c, D3e are read again where the change is written,
   * and the conditional update lets one decision through.
   */
  async approve(user: IAuthUser, id: string, audit: IAuditContext): Promise<void> {
    const request = await this.findRequest(id);
    await this.assertApprover(this.prisma, user, request, audit, `/payroll-requests/${id}/approve`);
    const noticeIds = await this.prisma.serializable(async (tx) => {
      const current = await tx.payrollAccountRequest.findUniqueOrThrow({
        where: { id },
        select: REQUEST_SELECT,
      });
      this.assertDecidable(current);
      this.assertAccountUnchanged(current);
      const decidedAt = new Date();
      const { count } = await tx.payrollAccountRequest.updateMany({
        where: { id, status: EPayrollRequestStatus.Pending },
        data: { status: EPayrollRequestStatus.Approved, decidedById: user.id, decidedAt },
      });
      if (count === 0) {
        throw conflict(EApiErrorCode.PayrollRequestClosed, 'The request no longer waits');
      }
      const isRemoval = current.kind === EPayrollRequestKind.Remove;
      await tx.employee.update({
        where: { id: current.employee.id },
        data: {
          bankId: isRemoval ? null : current.newBankId,
          bankAccountNo: isRemoval ? null : current.newAccountNo,
          bankAccountHolder: isRemoval ? null : current.newHolder,
          bankAccountNoHash: isRemoval ? null : current.newAccountNoHash,
          payrollAccountChangedAt: decidedAt,
        },
      });
      const noticeIds = [
        ...(await this.recordOwnerMails(tx, current, decidedAt)),
        ...(await this.recordDuplicateNotice(tx, user, current, decidedAt)),
      ];
      const plain = (stored: string | null): string | null =>
        stored === null ? null : this.cipher.decrypt(stored);
      await this.auditLog.record(tx, audit, [
        {
          action: EAuditAction.Update,
          objectType: EAuditObjectType.PayrollAccountRequest,
          module: EAuditModule.Fin01Hr,
          objectId: id,
          companyId: current.employee.companyId,
          before: { status: EPayrollRequestStatus.Pending },
          after: { status: EPayrollRequestStatus.Approved, employeeId: current.employee.id },
        },
        {
          action: EAuditAction.Update,
          objectType: EAuditObjectType.Employee,
          module: EAuditModule.Fin01Hr,
          objectId: current.employee.id,
          companyId: current.employee.companyId,
          before: {
            bankId: current.employee.bankId,
            bankAccountNo: plain(current.employee.bankAccountNo),
            bankAccountHolder: current.employee.bankAccountHolder,
          },
          after: {
            bankId: isRemoval ? null : current.newBankId,
            bankAccountNo: isRemoval ? null : plain(current.newAccountNo),
            bankAccountHolder: isRemoval ? null : current.newHolder,
          },
        },
      ]);
      return noticeIds;
    });
    this.notifications.dispatchAll(noticeIds);
  }

  /** D3, D3a: a reason is required; the record keeps its account. */
  async reject(user: IAuthUser, id: string, reason: string, audit: IAuditContext): Promise<void> {
    const request = await this.findRequest(id);
    await this.assertApprover(this.prisma, user, request, audit, `/payroll-requests/${id}/reject`);
    if (!reason.trim()) {
      throw fieldsRejected([fieldError('reason', EApiErrorCode.FieldRequired)]);
    }
    await this.prisma.serializable(async (tx) => {
      const current = await tx.payrollAccountRequest.findUniqueOrThrow({
        where: { id },
        select: REQUEST_SELECT,
      });
      this.assertDecidable(current);
      const { count } = await tx.payrollAccountRequest.updateMany({
        where: { id, status: EPayrollRequestStatus.Pending },
        data: {
          status: EPayrollRequestStatus.Rejected,
          decidedById: user.id,
          decidedAt: new Date(),
          rejectReason: reason.trim(),
        },
      });
      if (count === 0) {
        throw conflict(EApiErrorCode.PayrollRequestClosed, 'The request no longer waits');
      }
      await this.auditLog.record(tx, audit, {
        action: EAuditAction.Update,
        objectType: EAuditObjectType.PayrollAccountRequest,
        module: EAuditModule.Fin01Hr,
        objectId: id,
        companyId: current.employee.companyId,
        before: { status: EPayrollRequestStatus.Pending },
        after: {
          status: EPayrollRequestStatus.Rejected,
          rejectReason: reason.trim(),
          employeeId: current.employee.id,
        },
      });
    });
  }

  /** D3b, D3c (QT-16.2). */
  private assertDecidable(request: TRequestRow): void {
    if (request.status !== EPayrollRequestStatus.Pending) {
      throw conflict(EApiErrorCode.PayrollRequestClosed, 'The request no longer waits');
    }
    if (request.employee.company.status !== ECompanyStatus.Active) {
      throw conflict(EApiErrorCode.CompanyInactive, 'The company is inactive');
    }
  }

  /** D3e (QT-44.7b c): the account in use is still the one the request was sent against. */
  private assertAccountUnchanged(request: TRequestRow): void {
    const plain = (stored: string | null): string | null =>
      stored === null ? null : this.cipher.decrypt(stored);
    const { employee } = request;
    const isSame =
      employee.bankId === request.oldBankId &&
      employee.bankAccountHolder === request.oldHolder &&
      plain(employee.bankAccountNo) === plain(request.oldAccountNo);
    if (!isSame) {
      throw conflict(
        EApiErrorCode.PayrollAccountChangedSinceRequest,
        'The payroll account changed after the request was sent',
      );
    }
  }

  /**
   * QT-44.8: the account linked to the record, or the one unlinked from it within 90 days, hears of
   * the change at every address it used in that time, one mail each. Nobody: no mail.
   */
  private async recordOwnerMails(
    tx: Prisma.TransactionClient,
    request: TRequestRow,
    at: Date,
  ): Promise<string[]> {
    const since = new Date(at.getTime() - MAIL_HISTORY_DAYS * DAY_MS);
    const { employee } = request;
    const ownerId =
      employee.userId ??
      (employee.formerUserId &&
      employee.formerUserUnlinkedAt &&
      employee.formerUserUnlinkedAt >= since
        ? employee.formerUserId
        : null);
    if (ownerId === null) {
      return [];
    }
    const [owner, history] = await Promise.all([
      tx.user.findUniqueOrThrow({ where: { id: ownerId }, select: { email: true } }),
      tx.userEmailHistory.findMany({
        where: { userId: ownerId, usedUntil: { gte: since } },
        select: { email: true },
      }),
    ]);
    const addresses = [...new Set([owner.email, ...history.map(({ email }) => email)])];
    const isRemoval = request.kind === EPayrollRequestKind.Remove;
    const change = isRemoval
      ? 'REMOVED'
      : request.kind === EPayrollRequestKind.Add
        ? 'SET'
        : 'CHANGED';
    const masked =
      !isRemoval && request.newAccountNo
        ? maskPersonalNumber(this.cipher.decrypt(request.newAccountNo))
        : null;
    const notices: string[] = [];
    for (const sendTo of addresses) {
      notices.push(
        await this.notifications.record(tx, {
          kind: ENotificationKind.PayrollAccountChanged,
          recipientUserId: ownerId,
          payload: {
            change,
            employeeCode: employee.code,
            companyName: displayCompanyName(employee.company),
            bankName: isRemoval ? null : (request.newBank?.shortName ?? null),
            accountNo: masked,
            holder: isRemoval ? null : request.newHolder,
            at: at.toISOString(),
            sendTo,
          },
        }),
      );
    }
    return notices;
  }

  /** QT-44.7b a: the new number pays another record of another citizen id: the director hears. */
  private async recordDuplicateNotice(
    tx: Prisma.TransactionClient,
    approver: IAuthUser,
    request: TRequestRow,
    at: Date,
  ): Promise<string[]> {
    if (request.newAccountNoHash === null || request.newAccountNo === null) {
      return [];
    }
    const { employee } = request;
    const other = await tx.employee.findFirst({
      where: {
        id: { not: employee.id },
        bankAccountNoHash: request.newAccountNoHash,
        ...(employee.citizenIdHash
          ? { OR: [{ citizenIdHash: null }, { citizenIdHash: { not: employee.citizenIdHash } }] }
          : {}),
      },
      select: { code: true },
    });
    if (!other) {
      return [];
    }
    const [recipients, actor] = await Promise.all([
      this.controlRecipients.findForCompanyChange(tx, employee.companyId, [approver.id]),
      tx.user.findUniqueOrThrow({ where: { id: approver.id }, select: { name: true } }),
    ]);
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.PayrollAccountDuplicateControl,
      payload: {
        actor: actor.name,
        accountNo: maskPersonalNumber(this.cipher.decrypt(request.newAccountNo)),
        employeeCode: employee.code,
        employeeName: employee.fullName,
        companyName: displayCompanyName(employee.company),
        otherCode: other.code,
        at: at.toISOString(),
      },
    });
  }
}
