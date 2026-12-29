import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyStatus,
  EEmployeeWarning,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  EPermissionAction,
  hasPermission,
  isForeignBank,
  ISubmittedPayrollRequest,
  normalizePayrollAccountNo,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../../common/crypto/pii-cipher.service';
import { PiiHashService } from '../../../common/crypto/pii-hash.service';
import { AppException } from '../../../common/exceptions/app.exception';
import { fieldError, fieldsRejected } from '../../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../../common/rules/company-name';
import { isForeignKeyViolation } from '../../../database/prisma-errors';
import { PrismaService } from '../../../database/prisma.service';
import { PermissionsService } from '../../access-control/permissions.service';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { isRequestAlreadyPending } from '../employee.errors';
import { BankDocumentsService } from './bank-documents.service';
import {
  composeOtherPersonWhere,
  findConfirmerDirectory,
  findOwnerIds,
} from './payroll-request-store';
import {
  checkPayrollRequestFields,
  chooseConfirmer,
  IConfirmerChoice,
  ICurrentPayrollAccount,
  IPayrollRequestFields,
  isUsualConfirmer,
} from './payroll-request.rules';

const conflict = (code: EApiErrorCode, message: string, mentions: string[] = []): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, { mentions });

/** A request as the form sends it, the record named. */
export interface IPayrollRequestDraft extends IPayrollRequestFields {
  employeeId: string;
  /** `null`: sent without a bank document, and marked "Thiếu tệp" (Đ2h). */
  documentId: string | null;
  acknowledged: readonly string[];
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
  company: { select: { status: true } },
} as const satisfies Prisma.EmployeeSelect;

/** What a request is written from: the record as it stands, read in the same transaction. */
type TRecordForRequest = Prisma.EmployeeGetPayload<{ select: typeof RECORD_SELECT }>;

/** The record another person's account number was found on (Đ2f, Đ2g). */
interface IOtherRecord {
  code: string;
  companyId: string;
  company: { name: string; shortName: string | null };
}

const OTHER_RECORD_SELECT = {
  code: true,
  companyId: true,
  company: { select: { name: true, shortName: true } },
} as const satisfies Prisma.EmployeeSelect;

/**
 * Đ2f, Đ2g, raised where the rules are read. Its sentence names the other record only to a caller
 * who may see it, which is looked up once the transaction is over.
 */
class DuplicateAccountWarning extends Error {
  constructor(
    readonly code: EEmployeeWarning,
    readonly other: IOtherRecord,
  ) {
    super('The account number is known for another record');
  }
}

/** Everything a request is written from, once every rule of Đ2a to Đ2h let it through. */
interface IPreparedRequest {
  record: TRecordForRequest;
  accountNo: string | null;
  accountNoHash: string | null;
  document: { id: string; fileName: string } | null;
  confirmer: IConfirmerChoice & {
    /** The company the role is held at, as the sentence "Đã gửi" names it. */
    companyName: string;
    /** Not the usual confirmer of Bảng 3.2: a substitute of QT-44.5 d. */
    isFallback: boolean;
  };
}

/**
 * Sending a payroll account request (FIN-01 UC 4.8, sequence diagram 9, Đ1a to Đ2h) and taking it
 * back (step 3, Đ3a). Only for a record linked to the caller's own account, at whatever company
 * (QT-44.2 a, i); nobody changes a payroll account directly, every change waits for another person
 * to decide it (QT-44.2 b).
 */
/** Who sends or withdraws: the session's user, with whether they resigned everywhere. */
export type TPayrollSender = Pick<IAuthUser, 'id' | 'hasResigned'>;

@Injectable()
export class PayrollRequestSubmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
    private readonly hasher: PiiHashService,
    private readonly documents: BankDocumentsService,
    private readonly auditLog: AuditLogService,
    private readonly permissions: PermissionsService,
  ) {}

  /**
   * Step 2 before the password is asked for: the refusals and the warnings of sending, read as
   * sending reads them. Nothing is written, the document stays free.
   */
  async check(sender: TPayrollSender, draft: IPayrollRequestDraft): Promise<void> {
    await this.answer(sender, () =>
      this.prisma.$transaction(async (tx) => {
        await this.prepare(tx, sender.id, draft);
      }),
    );
  }

  /** Steps 1, 2 of sending. The password was checked. */
  async submit(
    sender: TPayrollSender,
    draft: IPayrollRequestDraft,
    audit: IAuditContext,
  ): Promise<ISubmittedPayrollRequest> {
    return this.answer(sender, () =>
      this.prisma.serializable(async (tx) =>
        this.write(tx, sender.id, await this.prepare(tx, sender.id, draft), draft, audit),
      ),
    );
  }

  /**
   * Step 3: only the sender, while it waits (QT-44.6 c); a closed one answers Đ3a. Someone who
   * resigned everywhere withdraws for their own record only (QT-43.4 e).
   */
  async withdraw(sender: TPayrollSender, requestId: string, audit: IAuditContext): Promise<void> {
    const userId = sender.id;
    await this.prisma.serializable(async (tx) => {
      const request = await tx.payrollAccountRequest.findFirst({
        where: {
          id: requestId,
          submittedById: userId,
          ...(sender.hasResigned ? { employee: { userId } } : {}),
        },
        select: {
          status: true,
          employeeId: true,
          employee: { select: { companyId: true, company: { select: { status: true } } } },
        },
      });
      if (!request) {
        throw new NotFoundException('Payroll account request not found');
      }
      if (request.status !== EPayrollRequestStatus.Pending) {
        throw conflict(EApiErrorCode.PayrollRequestClosed, 'The request no longer waits');
      }
      // D3c (QT-16.2 b): nothing of an inactive company changes, a withdrawal included.
      if (request.employee.company.status !== ECompanyStatus.Active) {
        throw conflict(EApiErrorCode.CompanyInactive, 'The company is inactive');
      }
      const { count } = await tx.payrollAccountRequest.updateMany({
        where: { id: requestId, status: EPayrollRequestStatus.Pending },
        data: { status: EPayrollRequestStatus.Withdrawn, withdrawnAt: new Date() },
      });
      if (count === 0) {
        throw conflict(EApiErrorCode.PayrollRequestClosed, 'The request no longer waits');
      }
      await this.auditLog.record(tx, audit, {
        action: EAuditAction.Update,
        objectType: EAuditObjectType.PayrollAccountRequest,
        module: EAuditModule.Fin01Hr,
        objectId: requestId,
        companyId: request.employee.companyId,
        before: { status: EPayrollRequestStatus.Pending },
        after: { status: EPayrollRequestStatus.Withdrawn, employeeId: request.employeeId },
      });
    });
  }

  /** Turns what the database and the rules raised into the answers of Đ2e, Đ2f, Đ2g. */
  private async answer<TResult>(
    sender: TPayrollSender,
    work: () => Promise<TResult>,
  ): Promise<TResult> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof DuplicateAccountWarning) {
        throw conflict(
          error.code,
          'The account number is known for another record',
          await this.composeMentions(sender, error.other),
        );
      }
      // Đ2e: a request for the record committed first; the index keeps only one waiting.
      if (isRequestAlreadyPending(error)) {
        throw conflict(EApiErrorCode.PayrollRequestPending, 'A request already waits');
      }
      // The record was deleted after it was read.
      if (isForeignKeyViolation(error, 'employeeId')) {
        throw new NotFoundException('Employee record not found');
      }
      throw error;
    }
  }

  /**
   * QT-44.7b a: the other record is named, with its company, to a sender who holds View of the
   * FIN-01-HR row there. Anyone else reads "một hồ sơ khác": every employee sends requests now.
   * So does someone who resigned everywhere, whatever role they still hold on paper (QT-43.4 e).
   */
  private async composeMentions(sender: TPayrollSender, other: IOtherRecord): Promise<string[]> {
    if (sender.hasResigned) {
      return [];
    }
    const held = await this.permissions.findHeld(sender.id, other.companyId);
    return hasPermission(held, EAuditModule.Fin01Hr, EPermissionAction.View)
      ? [other.code, displayCompanyName(other.company)]
      : [];
  }

  /**
   * Đ1a to Đ2h in the order the form shows them: the record is the caller's own, its company is
   * active (QT-16.2 a), nothing waits (Đ2e), the fields (Đ2a to Đ2c), the warnings (Đ2f, Đ2g), the
   * document (Đ2h); then who confirms. Reads only.
   */
  private async prepare(
    tx: Prisma.TransactionClient,
    userId: string,
    draft: IPayrollRequestDraft,
  ): Promise<IPreparedRequest> {
    const record = await tx.employee.findFirst({
      where: { id: draft.employeeId, userId },
      select: RECORD_SELECT,
    });
    if (!record) {
      throw new NotFoundException('Employee record not found');
    }
    if (record.company.status !== ECompanyStatus.Active) {
      throw conflict(EApiErrorCode.CompanyInactive, 'The company is inactive');
    }
    const pending = await tx.payrollAccountRequest.count({
      where: { employeeId: record.id, status: EPayrollRequestStatus.Pending },
    });
    if (pending > 0) {
      throw conflict(EApiErrorCode.PayrollRequestPending, 'A request already waits');
    }
    const current = this.currentAccountOf(record);
    // Step 1 (H1a, H1b): only what the page offers for the record, also when the route is called.
    if ((draft.kind === EPayrollRequestKind.Add) === (current !== null)) {
      throw fieldsRejected([fieldError('kind', EApiErrorCode.PayrollRequestKindMismatch)]);
    }
    const errors = checkPayrollRequestFields(draft, current);
    if (errors.length > 0) {
      throw fieldsRejected(errors);
    }
    const isRemoval = draft.kind === EPayrollRequestKind.Remove;
    const bank = isRemoval
      ? null
      : await tx.bank.findUnique({ where: { id: draft.bankId ?? '' }, select: { code: true } });
    // QT-44.1 a: "Ngân hàng nước ngoài" is a line of the catalogue, but not for a payroll account.
    if (!isRemoval && (!bank || isForeignBank(bank))) {
      throw fieldsRejected([fieldError('bankId', EApiErrorCode.BankNotInCatalogue)]);
    }
    const accountNo = isRemoval ? null : normalizePayrollAccountNo(draft.accountNo ?? '');
    const accountNoHash = this.hasher.hashOrNull(accountNo);
    if (accountNoHash !== null) {
      await this.warnAboutDuplicates(tx, record, accountNoHash, draft.acknowledged);
    }
    const document =
      draft.documentId === null
        ? null
        : await this.documents.findAttachable(tx, draft.documentId, userId);
    if (draft.documentId !== null && !document) {
      throw fieldsRejected([fieldError('documentId', EApiErrorCode.BankDocumentInvalid)]);
    }
    const confirmer = await this.chooseConfirmer(tx, record, userId);
    return { record, accountNo, accountNoHash, document, confirmer };
  }

  private async write(
    tx: Prisma.TransactionClient,
    userId: string,
    { record, accountNo, accountNoHash, document, confirmer }: IPreparedRequest,
    draft: IPayrollRequestDraft,
    audit: IAuditContext,
  ): Promise<ISubmittedPayrollRequest> {
    const isRemoval = draft.kind === EPayrollRequestKind.Remove;
    const account = {
      newBankId: isRemoval ? null : draft.bankId,
      newHolder: isRemoval ? null : (draft.holder?.trim() ?? null),
      reason: draft.reason.trim(),
    };
    if (document) {
      await this.documents.markAttached(tx, document.id);
    }
    const created = await tx.payrollAccountRequest.create({
      data: {
        ...account,
        employeeId: record.id,
        kind: draft.kind,
        oldBankId: record.bankId,
        oldAccountNo: record.bankAccountNo,
        oldHolder: record.bankAccountHolder,
        newAccountNo: accountNo === null ? null : this.cipher.encrypt(accountNo),
        newAccountNoHash: accountNoHash,
        documentId: document?.id ?? null,
        confirmerRole: confirmer.role,
        approverCompanyId: confirmer.companyId,
        submittedById: userId,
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
        ...account,
        employeeId: record.id,
        kind: draft.kind,
        newAccountNo: accountNo,
        documentName: document?.fileName ?? null,
        confirmerRole: confirmer.role,
        confirmerCompanyId: confirmer.companyId,
        isConfirmerFallback: confirmer.isFallback,
        hasConfirmer: confirmer.userIds.length > 0,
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
        confirmerRole: confirmer.role,
      },
      // QT-44.5 h: with nobody to confirm for now, the sentence says so and the request waits.
      confirmer:
        confirmer.userIds.length === 0
          ? null
          : {
              role: confirmer.role,
              companyName: confirmer.companyName,
              isOtherCompany: confirmer.companyId !== record.companyId,
            },
    };
  }

  private currentAccountOf(record: TRecordForRequest): ICurrentPayrollAccount | null {
    return record.bankId !== null && record.bankAccountNo !== null
      ? {
          bankId: record.bankId,
          accountNo: this.cipher.decrypt(record.bankAccountNo),
          holder: record.bankAccountHolder ?? '',
        }
      : null;
  }

  /**
   * Đ2f, Đ2g (QT-44.7b a): the number is the payroll account of a record of another person, or
   * waits for one. Asked once each; never blocks.
   */
  private async warnAboutDuplicates(
    tx: Prisma.TransactionClient,
    record: TRecordForRequest,
    accountNoHash: string,
    acknowledged: readonly string[],
  ): Promise<void> {
    const other = composeOtherPersonWhere(record);
    if (!acknowledged.includes(EEmployeeWarning.PayrollAccountInUse)) {
      const inUse = await tx.employee.findFirst({
        where: { ...other, bankAccountNoHash: accountNoHash },
        select: OTHER_RECORD_SELECT,
      });
      if (inUse) {
        throw new DuplicateAccountWarning(EEmployeeWarning.PayrollAccountInUse, inUse);
      }
    }
    if (!acknowledged.includes(EEmployeeWarning.PayrollAccountPending)) {
      const waiting = await tx.payrollAccountRequest.findFirst({
        where: {
          status: EPayrollRequestStatus.Pending,
          newAccountNoHash: accountNoHash,
          employee: other,
        },
        select: { employee: { select: OTHER_RECORD_SELECT } },
      });
      if (waiting) {
        throw new DuplicateAccountWarning(EEmployeeWarning.PayrollAccountPending, waiting.employee);
      }
    }
  }

  /** Bảng 3.2, QT-44.4, QT-44.5: who confirms, read now and fixed for good. */
  private async chooseConfirmer(
    tx: Prisma.TransactionClient,
    record: TRecordForRequest,
    senderId: string,
  ): Promise<IPreparedRequest['confirmer']> {
    const [directory, ownerIds] = await Promise.all([
      findConfirmerDirectory(tx),
      findOwnerIds(tx, record),
    ]);
    const facts = { ...directory, recordCompanyId: record.companyId, senderId, ownerIds };
    const choice = chooseConfirmer(facts);
    const company = await tx.company.findUniqueOrThrow({
      where: { id: choice.companyId },
      select: { name: true, shortName: true },
    });
    return {
      ...choice,
      companyName: displayCompanyName(company),
      isFallback: !isUsualConfirmer(choice, facts),
    };
  }
}
