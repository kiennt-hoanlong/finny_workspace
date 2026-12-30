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
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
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
import {
  composeOtherPersonWhere,
  findConfirmerDirectory,
  findOwnerIds,
} from './payroll-request-store';
import { IConfirmerChoice, resolveConfirmers } from './payroll-request.rules';

const conflict = (code: EApiErrorCode, message: string): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message);

const confirmerNoLongerValid = (): AppException =>
  conflict(
    EApiErrorCode.PayrollConfirmerNoLongerValid,
    'You are not, or no longer, a confirmer of this request',
  );

const DAY_MS = 24 * 60 * 60 * 1000;
/** QT-44.8 b: the owner hears of a change at every address used in the last 90 days. */
const MAIL_HISTORY_DAYS = 90;

export const REQUEST_SELECT = {
  id: true,
  kind: true,
  status: true,
  confirmerRole: true,
  approverCompanyId: true,
  submittedById: true,
  decidedById: true,
  oldBankId: true,
  oldAccountNo: true,
  oldHolder: true,
  newBankId: true,
  newAccountNo: true,
  newAccountNoHash: true,
  newHolder: true,
  newBank: { select: { shortName: true } },
  documentId: true,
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
      personalDataErasedAt: true,
      company: { select: { name: true, shortName: true, status: true } },
      user: { select: { status: true } },
    },
  },
} as const satisfies Prisma.PayrollAccountRequestSelect;

export type TRequestRow = Prisma.PayrollAccountRequestGetPayload<{
  select: typeof REQUEST_SELECT;
}>;

/** What the confirmers of a request are read from. */
type TConfirmedRequest = Pick<
  TRequestRow,
  'confirmerRole' | 'approverCompanyId' | 'submittedById' | 'employee'
>;

/** D3g (QT-44.9 f): the account of the record's owner is locked, by hand, by the system or urgently. */
export const isOwnerLocked = ({ employee }: Pick<TRequestRow, 'employee'>): boolean =>
  employee.user?.status === UserStatus.LOCKED;

/**
 * Deciding a payroll account request (FIN-01 UC 4.8, confirming steps 1 to 4, sequence diagram 9).
 * Only a valid confirmer decides: whoever holds the role fixed when it was sent, or the substitute
 * while nobody does (QT-44.5, QT-44.9 c); never its sender nor the record's owner. The first
 * decision closes it (QT-44.7).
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
  async assertConfirmer(
    user: IAuthUser,
    request: TRequestRow,
    audit: IAuditContext,
    path: string,
  ): Promise<void> {
    if (!(await this.isConfirmer(this.prisma, user.id, request))) {
      await this.logRefusal(request, audit, path);
      throw new AppException(HttpStatus.FORBIDDEN, EApiErrorCode.PermissionDenied, 'Not yours');
    }
  }

  /**
   * Whether the user may decide the request now. Someone who holds no role at any company opens
   * no request page and decides nothing, the head of an HR department included (project owner,
   * TASK-1317): that person still counts as the holder of the fixed role, so the request waits
   * for them and no substitute steps in.
   */
  async isConfirmer(
    db: Prisma.TransactionClient | PrismaService,
    userId: string,
    request: TConfirmedRequest,
  ): Promise<boolean> {
    const { userIds } = await this.findConfirmers(db, request);
    if (!userIds.includes(userId)) {
      return false;
    }
    return (await db.userCompanyRole.count({ where: { userId } })) > 0;
  }

  /** QT-44.5 e, QT-44.9 b c: the fixed role, read against the people of this moment. */
  async findConfirmers(
    db: Prisma.TransactionClient | PrismaService,
    request: TConfirmedRequest,
  ): Promise<IConfirmerChoice> {
    const [directory, ownerIds] = await Promise.all([
      findConfirmerDirectory(db),
      findOwnerIds(db, request.employee),
    ]);
    return resolveConfirmers(
      { role: request.confirmerRole, companyId: request.approverCompanyId },
      {
        ...directory,
        recordCompanyId: request.employee.companyId,
        senderId: request.submittedById,
        ownerIds,
      },
    );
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
   * Step 3, the moment "Xác nhận" is pressed: D3b, D3c, D3f and D3g are answered before the
   * password is asked for. Changes nothing.
   */
  async checkApproval(user: IAuthUser, id: string, audit: IAuditContext): Promise<void> {
    const request = await this.findRequest(id);
    await this.assertStillConfirmer(user, request, audit, `/payroll-requests/${id}/approve/checks`);
    this.assertDecidable(request);
    this.assertOwnerNotLocked(request);
  }

  /**
   * Steps 3, 4: the password was checked. D3b, D3c, D3f, D3g and D3e are read again where the
   * change is written, and the conditional update lets one decision through.
   */
  async approve(user: IAuthUser, id: string, audit: IAuditContext): Promise<void> {
    const request = await this.findRequest(id);
    await this.assertStillConfirmer(user, request, audit, `/payroll-requests/${id}/approve`);
    const noticeIds = await this.prisma.serializable(async (tx) => {
      const current = await tx.payrollAccountRequest.findUniqueOrThrow({
        where: { id },
        select: REQUEST_SELECT,
      });
      await this.assertConfirmerInside(tx, user.id, current);
      this.assertDecidable(current);
      this.assertOwnerNotLocked(current);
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

  /** Steps 3, 4, D3a: a reason is required; the record keeps its account. */
  async reject(user: IAuthUser, id: string, reason: string, audit: IAuditContext): Promise<void> {
    if (!reason.trim()) {
      throw fieldsRejected([fieldError('reason', EApiErrorCode.FieldRequired)]);
    }
    const request = await this.findRequest(id);
    await this.assertStillConfirmer(user, request, audit, `/payroll-requests/${id}/reject`);
    await this.prisma.serializable(async (tx) => {
      const current = await tx.payrollAccountRequest.findUniqueOrThrow({
        where: { id },
        select: REQUEST_SELECT,
      });
      await this.assertConfirmerInside(tx, user.id, current);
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

  private async logRefusal(
    request: TRequestRow,
    audit: IAuditContext,
    path: string,
  ): Promise<void> {
    await this.auditLog.recordRejection(audit, {
      path,
      attempted: 'decide a payroll account request',
      reason: EAuditRejectionReason.MissingPermission,
      module: EAuditModule.Fin01Hr,
      objectType: EAuditObjectType.PayrollAccountRequest,
      objectId: request.id,
      companyId: request.employee.companyId,
    });
  }

  /**
   * D3f, before anything is written: someone who is not, or no longer, a valid confirmer of the
   * request changes nothing, and the attempt is logged. They are told the same whatever became of
   * the request: its state is for its confirmers only (D3b, D3c).
   */
  private async assertStillConfirmer(
    user: IAuthUser,
    request: TRequestRow,
    audit: IAuditContext,
    path: string,
  ): Promise<void> {
    if (await this.isConfirmer(this.prisma, user.id, request)) {
      return;
    }
    await this.logRefusal(request, audit, path);
    throw confirmerNoLongerValid();
  }

  /**
   * D3f again where the decision is written (QT-44.9 c): a head replaced, or locked, by a save
   * that commits at the same moment collides with this transaction instead of slipping by.
   */
  private async assertConfirmerInside(
    tx: Prisma.TransactionClient,
    userId: string,
    request: TRequestRow,
  ): Promise<void> {
    if (!(await this.isConfirmer(tx, userId, request))) {
      throw confirmerNoLongerValid();
    }
  }

  /** D3g (QT-44.9 f): only "Từ chối" is left once the owner's account is locked. */
  private assertOwnerNotLocked(request: TRequestRow): void {
    if (isOwnerLocked(request)) {
      throw conflict(
        EApiErrorCode.PayrollOwnerLocked,
        "The account of the record's owner is locked",
      );
    }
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

  /** QT-44.7b a: the new number pays a record of another person: the director hears. */
  private async recordDuplicateNotice(
    tx: Prisma.TransactionClient,
    confirmer: IAuthUser,
    request: TRequestRow,
    at: Date,
  ): Promise<string[]> {
    if (request.newAccountNoHash === null || request.newAccountNo === null) {
      return [];
    }
    const { employee } = request;
    const other = await tx.employee.findFirst({
      where: {
        ...composeOtherPersonWhere(employee),
        bankAccountNoHash: request.newAccountNoHash,
      },
      select: { code: true },
    });
    if (!other) {
      return [];
    }
    const [recipients, actor] = await Promise.all([
      this.controlRecipients.findForCompanyChange(tx, employee.companyId, [confirmer.id]),
      tx.user.findUniqueOrThrow({ where: { id: confirmer.id }, select: { name: true } }),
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
