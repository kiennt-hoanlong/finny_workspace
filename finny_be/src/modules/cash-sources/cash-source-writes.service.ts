import {
  composePermissionCode,
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalTargetType,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECashSourceWarning,
  ECatalogStatus,
  EPermissionAction,
  EStoredFilePurpose,
  IApiFieldError,
  IApprovalChange,
  ICashSourceCheck,
  ICashSourceInput,
  ICashSourceSaved,
  IChangeCustodianInput,
  ICreateCashSourceInput,
  ISendCashSourceChangeInput,
  ISendCashSourceInput,
  isForeignBank,
  IUpdateCashSourceInput,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { CashSourceStatus, Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { diffFields } from '../../common/rules/diff-fields';
import { isForeignKeyViolation, isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { lockRow, TReadBooks, writeBehindRowLock } from '../../database/row-lock';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { approvalRefusal } from '../approvals/approval-errors';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { CashSourceBalanceService } from './cash-source-balance.service';
import { CashSourceReadsService } from './cash-source-reads.service';
import { CashSourceVersionsService } from './cash-source-versions.service';
import {
  composeActionRefusalMentions,
  composeCodeTakenError,
  ECashSourceAction,
  findActionRefusal,
  TCashSourceAction,
  findChangedLockedFields,
  findDraftErrors,
  pickWalletProvider,
} from './cash-source.rules';
import { TCashSourceRow } from './cash-source.view';

type TClient = Prisma.TransactionClient;

const { ACTIVE, INACTIVE } = CashSourceStatus;

/** How a change is run: with the books read in the transaction, or behind the lock of the source. */
type TTransact = <T>(work: (tx: TClient, readBooks: TReadBooks) => Promise<T>) => Promise<T>;

const FIN02_VIEW = composePermissionCode(EAuditModule.Fin02, EPermissionAction.View);

/** A change of a source for the CEO to confirm. */
interface ISourceChange {
  kind: EApprovalRequestKind;
  data: Record<string, unknown>;
  /** Refuses a source changed since it was read, or a change done already. */
  assertVersion: (tx: TClient, row: TCashSourceRow) => Promise<unknown>;
  /** Refuses what cannot be sent, then answers what the CEO reads. */
  describe: (tx: TClient, row: TCashSourceRow, readBooks: TReadBooks) => Promise<IApprovalChange[]>;
}

const conflict = (code: EApiErrorCode, message: string, mentions: string[] = []): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, { mentions });

/** A line of the audit log about one cash source. */
export const composeCashSourceEntry = (
  action: EAuditAction,
  row: { id: string; companyId: string },
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.CashSource,
  objectId: row.id,
  companyId: row.companyId,
  before: before && { ...before },
  after: after && { ...after },
});

/** 3f, 3k: what a save lets through but points out. */
const composeWarnings = (
  input: ICashSourceInput,
  isNumberElsewhere: boolean,
): ECashSourceWarning[] => [
  ...(input.kind === 'BANK' && !input.confirmationFileId ? [ECashSourceWarning.MissingFile] : []),
  ...(isNumberElsewhere ? [ECashSourceWarning.AccountNumberElsewhere] : []),
];

/** The fields an edit writes, as stored. */
const toStored = (input: ICashSourceInput) => ({
  name: input.name.trim(),
  kind: input.kind,
  bankId: input.bankId,
  walletProvider: pickWalletProvider(input),
  accountNumber: input.accountNumber?.trim() || null,
  branch: input.branch,
  currencyCode: input.currencyCode,
  accountId: input.accountId,
  minBalance: input.minBalance,
  maxCashBalance: input.maxCashBalance,
  confirmationFileId: input.confirmationFileId,
});

const rowValues = (row: TCashSourceRow) => ({
  name: row.name,
  kind: row.kind,
  bankId: row.bankId,
  walletProvider: row.walletProvider,
  accountNumber: row.accountNumber,
  branch: row.branch,
  currencyCode: row.currencyCode,
  accountId: row.accountId,
  minBalance: row.minBalance?.toNumber() ?? null,
  maxCashBalance: row.maxCashBalance?.toNumber() ?? null,
  confirmationFileId: row.confirmationFileId,
});

/**
 * The writes of "Nguồn tiền" (FIN-02 UC 4.16). Creating, changing the custodian, stopping and
 * restarting go through the CEO (QT-59 e): the source is written as it waits and the change is
 * sent in the same transaction. An edit is saved at once and told to the CEO (QT-59 h).
 */
@Injectable()
export class CashSourceWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reads: CashSourceReadsService,
    private readonly balance: CashSourceBalanceService,
    private readonly approvals: ApprovalsService,
    private readonly files: UploadedFilesService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
    private readonly recipients: ControlRecipientsService,
    private readonly versions: CashSourceVersionsService,
  ) {}

  /** "Lưu" of the add form: everything 3a to 3k checks, before the send dialog opens. */
  async check(user: IAuthUser, input: ICreateCashSourceInput): Promise<ICashSourceCheck> {
    const companyId = workingCompanyOf(user);
    return this.prisma.serializable((tx) => this.validate(tx, companyId, input, null));
  }

  /** "Gửi" of the send dialog: the source waits for the CEO (bước 3). */
  async create(
    user: IAuthUser,
    input: ISendCashSourceInput,
    context: IAuditContext,
  ): Promise<ICashSourceSaved> {
    const companyId = workingCompanyOf(user);
    let saved: { id: string; warnings: ECashSourceWarning[]; noticeIds: string[] };
    try {
      saved = await this.prisma.serializable(async (tx) => {
        const { warnings } = await this.validate(tx, companyId, input, null);
        await this.attachConfirmation(tx, input.confirmationFileId, user);
        const row = await tx.cashSource.create({
          data: {
            ...toStored(input),
            companyId,
            code: input.code.trim(),
            custodianUserId: input.custodianUserId,
            status: CashSourceStatus.PENDING,
          },
          select: { id: true, companyId: true, code: true },
        });
        await this.auditLog.record(
          tx,
          context,
          composeCashSourceEntry(EAuditAction.Create, row, null, {
            code: row.code,
            ...toStored(input),
            custodianUserId: input.custodianUserId,
          }),
        );
        const noticeIds = await this.approvals.submit(
          tx,
          {
            kind: EApprovalRequestKind.CashSourceCreate,
            companyId,
            targetType: EApprovalTargetType.CashSource,
            targetKey: row.id,
            targetLabel: row.code,
            changes: await this.describeCreation(tx, row.code, input),
            data: {},
            reason: input.reason,
            evidenceFileIds: input.evidenceFileIds ?? [],
            requesterId: user.id,
          },
          context,
        );
        return { id: row.id, warnings, noticeIds };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        // The winner of the race decides the answer: still waiting is 1a, otherwise 3a.
        const code = input.code.trim();
        const winner = await this.prisma.cashSource.findUnique({
          where: { companyId_code: { companyId, code } },
          select: { status: true },
        });
        const { name } = await this.prisma.company.findUniqueOrThrow({
          where: { id: companyId },
          select: { name: true },
        });
        throw fieldsRejected([
          composeCodeTakenError(winner?.status === CashSourceStatus.PENDING, code, name),
        ]);
      }
      throw error;
    }
    this.notifications.dispatchAll(saved.noticeIds);
    return { source: await this.reads.findOne(user, saved.id), warnings: saved.warnings };
  }

  /**
   * Luồng sửa bước 1: saved at once, told to the CEO. Sửa 1a locks five fields once confirmed;
   * the code never changes (issue #23); an inactive source keeps to its name (issue #20). Sent
   * again, it answers the same warnings and tells nobody twice.
   */
  async update(
    user: IAuthUser,
    id: string,
    { expectedUpdatedAt, ...input }: IUpdateCashSourceInput & { code?: string },
    context: IAuditContext,
  ): Promise<ICashSourceSaved> {
    const companyId = workingCompanyOf(user);
    const { warnings, noticeIds } = await this.prisma.serializable(async (tx) => {
      const row = await this.versions.findForWrite(tx, companyId, id, context);
      const next = toStored(input);
      const before = rowValues(row);
      const diff = diffFields(before, next);
      const changed = Object.keys(diff.after);
      const isSame =
        changed.length === 0 && (input.code === undefined || input.code.trim() === row.code);
      if (
        (await this.versions.assertFresh(tx, row, expectedUpdatedAt, context, isSame)) === 'repeat'
      ) {
        const isInactive = row.status === CashSourceStatus.INACTIVE;
        return {
          warnings: isInactive ? [] : await this.findWarnings(tx, input, id),
          noticeIds: [],
        };
      }
      await this.assertMay(tx, row, ECashSourceAction.Edit);
      if (input.code !== undefined && input.code.trim() !== row.code) {
        throw conflict(EApiErrorCode.CashSourceCodeLocked, 'The code of a cash source is fixed');
      }
      if (row.status === CashSourceStatus.INACTIVE) {
        const others = changed.filter((key) => key !== 'name');
        if (others.length > 0) {
          throw conflict(
            EApiErrorCode.CashSourceInactiveLocked,
            'An inactive source keeps to its name',
            [row.code],
          );
        }
      }
      const locked = findChangedLockedFields(
        { ...before, code: row.code },
        { ...next, code: row.code },
        row.status !== CashSourceStatus.PENDING,
      );
      if (locked.length > 0) {
        throw conflict(EApiErrorCode.CashSourceFieldLocked, 'Confirmed fields are locked', [
          row.code,
          ...locked,
        ]);
      }
      // An inactive source only takes a new name (checked above): nothing else to check.
      const checked =
        row.status === CashSourceStatus.INACTIVE
          ? { warnings: [] }
          : await this.validate(
              tx,
              companyId,
              { ...input, code: row.code, custodianUserId: row.custodianUserId },
              row,
            );
      if (next.confirmationFileId !== row.confirmationFileId) {
        await this.attachConfirmation(tx, next.confirmationFileId, user);
      }
      if (changed.length === 0) {
        return { warnings: checked.warnings, noticeIds: [] };
      }
      await tx.cashSource.update({ where: { id }, data: next });
      await this.auditLog.record(
        tx,
        context,
        composeCashSourceEntry(EAuditAction.Update, row, diff.before, diff.after),
      );
      return {
        warnings: checked.warnings,
        noticeIds: await this.recordEdited(tx, row, user, changed),
      };
    });
    this.notifications.dispatchAll(noticeIds);
    return { source: await this.reads.findOne(user, id), warnings };
  }

  /** Luồng sửa bước 2: the new custodian takes over once the CEO confirms (QT-80 e). */
  async changeCustodian(
    user: IAuthUser,
    id: string,
    input: IChangeCustodianInput,
    context: IAuditContext,
  ): Promise<ICashSourceSaved> {
    const companyId = workingCompanyOf(user);
    const { custodianUserId, expectedUpdatedAt } = input;
    await this.send(user, id, input, context, {
      kind: EApprovalRequestKind.CashSourceCustodianChange,
      data: { custodianUserId },
      // Already in place, they are named below: that says more than who changed the source.
      assertVersion: (tx, row) =>
        custodianUserId === row.custodianUserId
          ? Promise.resolve()
          : this.versions.assertFresh(tx, row, expectedUpdatedAt, context),
      describe: async (tx, row) => {
        await this.assertMay(tx, row, ECashSourceAction.ChangeCustodian);
        if (custodianUserId === row.custodianUserId) {
          throw conflict(EApiErrorCode.CashSourceSameCustodian, 'Already the custodian', [
            row.custodian.name,
            row.code,
          ]);
        }
        await this.assertEligible(tx, companyId, custodianUserId, 'custodianUserId');
        const next = await tx.user.findUniqueOrThrow({
          where: { id: custodianUserId },
          select: { name: true },
        });
        return [{ field: 'custodian', before: row.custodian.name, after: next.name }];
      },
    });
    return { source: await this.reads.findOne(user, id), warnings: [] };
  }

  /** "Ngừng dùng" pressed: 3a and what waits, before the send dialog opens; nothing is written. */
  async checkDeactivation(user: IAuthUser, id: string, context: IAuditContext): Promise<void> {
    const companyId = workingCompanyOf(user);
    await this.prisma.serializable(async (tx) => {
      const row = await this.versions.findForWrite(tx, companyId, id, context);
      await this.assertMay(tx, row, ECashSourceAction.Deactivate);
      await this.assertSettled(tx, (read) => read(tx), row);
    });
  }

  /**
   * Luồng sửa bước 3, once settled (3a, QT-59 g). The source is held while the books are asked: a
   * posting under way is waited for. The CEO's decision asks again (Xác nhận 2c).
   */
  async deactivate(
    user: IAuthUser,
    id: string,
    input: ISendCashSourceChangeInput,
    context: IAuditContext,
  ): Promise<ICashSourceSaved> {
    await this.send(
      user,
      id,
      input,
      context,
      {
        kind: EApprovalRequestKind.CashSourceDeactivate,
        data: {},
        assertVersion: (tx, row) =>
          this.versions.assertMovable(tx, row, INACTIVE, input.expectedUpdatedAt, context),
        describe: async (tx, row, readBooks) => {
          await this.assertMay(tx, row, ECashSourceAction.Deactivate);
          await lockRow(tx, 'cash_sources', row.id);
          await this.assertSettled(tx, readBooks, row);
          return [{ field: 'status', before: row.status, after: INACTIVE }];
        },
      },
      (work) => writeBehindRowLock(this.prisma, work),
    );
    return { source: await this.reads.findOne(user, id), warnings: [] };
  }

  /** Luồng sửa bước 3; issue #19: not while its currency or account is out of use. */
  async reactivate(
    user: IAuthUser,
    id: string,
    input: ISendCashSourceChangeInput,
    context: IAuditContext,
  ): Promise<ICashSourceSaved> {
    const companyId = workingCompanyOf(user);
    await this.send(user, id, input, context, {
      kind: EApprovalRequestKind.CashSourceReactivate,
      data: {},
      assertVersion: (tx, row) =>
        this.versions.assertMovable(tx, row, ACTIVE, input.expectedUpdatedAt, context),
      describe: async (tx, row) => {
        await this.assertMay(tx, row, ECashSourceAction.Reactivate);
        if (!(await this.isCurrencyActive(tx, row.currencyCode))) {
          throw conflict(EApiErrorCode.CashSourceReactivateCurrencyInactive, 'Inactive currency', [
            row.code,
            row.currencyCode,
          ]);
        }
        if (!(await this.isAccountUsable(tx, companyId, row.accountId))) {
          throw conflict(EApiErrorCode.CashSourceReactivateAccountUnusable, 'Unusable account', [
            row.code,
            row.account.code,
          ]);
        }
        return [{ field: 'status', before: row.status, after: ACTIVE }];
      },
    });
    return { source: await this.reads.findOne(user, id), warnings: [] };
  }

  /** Luồng sửa bước 4: a source no entry uses yet (4a waits for FIN-13 to keep the books). */
  async remove(
    user: IAuthUser,
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<void> {
    const companyId = workingCompanyOf(user);
    try {
      await this.prisma.serializable(async (tx) => {
        const row = await this.versions.findForDelete(tx, companyId, id, context);
        if (!row) {
          return;
        }
        await this.versions.assertFresh(tx, row, expectedUpdatedAt, context);
        await this.assertMay(tx, row, ECashSourceAction.Delete);
        await tx.cashSource.delete({ where: { id } });
        await this.auditLog.record(
          tx,
          context,
          composeCashSourceEntry(
            EAuditAction.Delete,
            row,
            { code: row.code, name: row.name },
            null,
          ),
        );
      });
    } catch (error) {
      if (isForeignKeyViolation(error, '_fkey')) {
        throw conflict(EApiErrorCode.CashSourceInUse, 'The cash source is used');
      }
      throw error;
    }
  }

  /**
   * A change of a source sent to the CEO with the reason and files of the send dialog. The request
   * the caller already sent stays the only one: sent again, it is a success told to nobody.
   */
  private async send(
    user: IAuthUser,
    id: string,
    input: ISendCashSourceChangeInput,
    context: IAuditContext,
    { kind, data, assertVersion, describe }: ISourceChange,
    transact: TTransact = (work) => this.prisma.serializable((tx) => work(tx, (read) => read(tx))),
  ): Promise<void> {
    const companyId = workingCompanyOf(user);
    let noticeIds: string[];
    let code = '';
    const submit = () =>
      transact(async (tx, readBooks) => {
        const row = await this.versions.findForWrite(tx, companyId, id, context);
        code = row.code;
        const request = { ...input, kind, data, requesterId: user.id };
        if (await this.versions.isSentAgain(tx, id, request)) {
          return [];
        }
        await assertVersion(tx, row);
        const changes = await describe(tx, row, readBooks);
        return this.approvals.submit(
          tx,
          {
            kind,
            companyId,
            targetType: EApprovalTargetType.CashSource,
            targetKey: row.id,
            targetLabel: row.code,
            changes,
            data,
            reason: input.reason,
            evidenceFileIds: input.evidenceFileIds ?? [],
            requesterId: user.id,
          },
          context,
        );
      });
    try {
      noticeIds = await submit().catch((error: unknown) => {
        if (!isUniqueViolation(error)) {
          throw error;
        }
        // Another request of the kind was saved meanwhile: asked again, it is this one or not.
        return submit();
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw approvalRefusal.alreadyPending(EApprovalTargetType.CashSource, code);
      }
      throw error;
    }
    this.notifications.dispatchAll(noticeIds);
  }

  /** Ngừng dùng 3a. The amount is for whoever may stop the source, View of FIN-13 or not. */
  private async assertSettled(
    tx: TClient,
    readBooks: TReadBooks,
    row: TCashSourceRow,
  ): Promise<void> {
    const left = await this.balance.findLeft(readBooks, row);
    if (left) {
      const decimals = await this.balance.findDecimals(tx, left.currencyCode);
      throw conflict(EApiErrorCode.CashSourceHasBalance, 'The books leave something in it', [
        row.code,
        String(left.amount),
        left.currencyCode,
        String(decimals),
      ]);
    }
  }

  private async assertMay(
    tx: TClient,
    row: TCashSourceRow,
    action: TCashSourceAction,
  ): Promise<void> {
    const pending = await this.approvals.findPendingKinds(tx, EApprovalTargetType.CashSource, [
      row.id,
    ]);
    const refusal = findActionRefusal(row.status, pending.get(row.id) ?? [], action);
    if (refusal) {
      throw conflict(
        refusal,
        'The action is refused in the current state',
        composeActionRefusalMentions(refusal, row.code, action),
      );
    }
  }

  /**
   * Every rule the database decides, with the pure ones: 3a, 3g, 3k, a currency or an account
   * out of use (issue #21 câu 5, 6). All wrong fields at once; the warnings of 3f and 3k.
   */
  private async validate(
    tx: TClient,
    companyId: string,
    input: ICreateCashSourceInput,
    current: TCashSourceRow | null,
  ): Promise<ICashSourceCheck> {
    const account = await tx.account.findUnique({
      where: { id: input.accountId },
      select: { code: true },
    });
    const errors: IApiFieldError[] = findDraftErrors({
      ...input,
      accountCode: account?.code ?? null,
    });
    if (account && !errors.some((error) => error.field === 'accountId')) {
      if (!(await this.isAccountUsable(tx, companyId, input.accountId))) {
        errors.push(
          fieldError('accountId', EApiErrorCode.CashSourceAccountUnusable, [account.code]),
        );
      }
    }
    if (!(await this.isCurrencyActive(tx, input.currencyCode))) {
      errors.push(
        fieldError('currencyCode', EApiErrorCode.CashSourceCurrencyUnusable, [input.currencyCode]),
      );
    }
    if (!current && input.bankId && !(await this.isBankOffered(tx, input.bankId))) {
      // Bảng 4.16 dòng 5: the form offers no "Ngân hàng nước ngoài". A source that has it keeps it:
      // its bank never changes once it is added (QT-59 f).
      errors.push(fieldError('bankId', EApiErrorCode.CashSourceBankRequired));
    }
    if (!current) {
      const code = input.code.trim();
      const taken = await tx.cashSource.findUnique({
        where: { companyId_code: { companyId, code } },
        select: { status: true, company: { select: { name: true } } },
      });
      if (taken) {
        const isPending = taken.status === CashSourceStatus.PENDING;
        errors.push(composeCodeTakenError(isPending, code, taken.company.name));
      }
      const custodian = await this.reads.findCustodianFacts(tx, companyId, input.custodianUserId);
      if (!custodian.isEligible) {
        errors.push(
          this.ineligibleError(
            custodian.companyName,
            custodian.isDualRoleAllowed,
            'custodianUserId',
          ),
        );
      }
    }
    const sameNumber = await this.findSameNumber(tx, input, current?.id);
    const sameCompany = sameNumber.find((source) => source.companyId === companyId);
    if (sameCompany) {
      errors.push(
        fieldError('accountNumber', EApiErrorCode.CashSourceAccountNumberTaken, [sameCompany.code]),
      );
    }
    if (errors.length > 0) {
      throw fieldsRejected(errors);
    }
    return { warnings: composeWarnings(input, sameNumber.length > 0) };
  }

  /** The other sources with the account number, of any company. */
  private async findSameNumber(
    tx: TClient,
    input: ICashSourceInput,
    exceptId?: string,
  ): Promise<{ code: string; companyId: string }[]> {
    const accountNumber = input.accountNumber?.trim() || null;
    return accountNumber
      ? tx.cashSource.findMany({
          where: { accountNumber, id: exceptId ? { not: exceptId } : undefined },
          select: { code: true, companyId: true },
        })
      : [];
  }

  /** What a save already made pointed out, for whoever sends it again. */
  private async findWarnings(
    tx: TClient,
    input: ICashSourceInput,
    id: string,
  ): Promise<ECashSourceWarning[]> {
    return composeWarnings(input, (await this.findSameNumber(tx, input, id)).length > 0);
  }

  private ineligibleError(
    companyName: string,
    isDualRoleAllowed: boolean,
    field: string,
  ): IApiFieldError {
    return fieldError(field, EApiErrorCode.CashSourceCustodianIneligible, [
      companyName,
      isDualRoleAllowed ? 'DUAL' : 'CASHIER',
    ]);
  }

  private async assertEligible(
    tx: TClient,
    companyId: string,
    userId: string,
    field: string,
  ): Promise<void> {
    const facts = await this.reads.findCustodianFacts(tx, companyId, userId);
    if (!facts.isEligible) {
      throw fieldsRejected([
        this.ineligibleError(facts.companyName, facts.isDualRoleAllowed, field),
      ]);
    }
  }

  private async isBankOffered(tx: TClient, id: string): Promise<boolean> {
    const bank = await tx.bank.findUnique({ where: { id }, select: { code: true } });
    return bank !== null && !isForeignBank(bank);
  }

  async isCurrencyActive(tx: TClient, code: string): Promise<boolean> {
    const currency = await tx.currency.findUnique({ where: { code }, select: { status: true } });
    return currency?.status === ECatalogStatus.Active;
  }

  async isAccountUsable(tx: TClient, companyId: string, accountId: string): Promise<boolean> {
    const accounts = await this.reads.findPostableAccounts(tx, companyId);
    return accounts.some((account) => account.id === accountId);
  }

  /**
   * A confirmation the caller uploaded at the working company and no record holds yet; a file
   * already attached is kept.
   */
  private async attachConfirmation(
    tx: TClient,
    fileId: string | null,
    user: IAuthUser,
  ): Promise<void> {
    const owner = {
      uploadedById: user.id,
      companyId: workingCompanyOf(user),
      purpose: EStoredFilePurpose.CashSourceConfirmation,
    };
    if (fileId && !(await this.files.attach(tx, [fileId], owner))) {
      throw fieldsRejected([
        fieldError('confirmationFileId', EApiErrorCode.ApprovalFileNotAttachable),
      ]);
    }
  }

  /** Bảng 4.9b row 4: what the CEO reads of a new source. */
  private async describeCreation(
    tx: TClient,
    code: string,
    input: ICreateCashSourceInput,
  ): Promise<IApprovalChange[]> {
    const [account, custodian, bank] = await Promise.all([
      tx.account.findUniqueOrThrow({
        where: { id: input.accountId },
        select: { code: true, name: true },
      }),
      tx.user.findUniqueOrThrow({ where: { id: input.custodianUserId }, select: { name: true } }),
      input.bankId
        ? tx.bank.findUnique({ where: { id: input.bankId }, select: { shortName: true } })
        : null,
    ]);
    const added = (field: string, after: string | number | null): IApprovalChange => ({
      field,
      before: null,
      after: after === null ? null : String(after),
    });
    return [
      added('code', code),
      added('name', input.name.trim()),
      added('kind', input.kind),
      added('bank', bank?.shortName ?? input.walletProvider),
      added('accountNumber', input.accountNumber),
      added('currencyCode', input.currencyCode),
      added('account', `${account.code} ${account.name}`),
      added('custodian', custodian.name),
      added('maxCashBalance', input.maxCashBalance),
    ].filter((change) => change.after !== null);
  }

  /** QT-59 h, QT-80 g: the CEO of the company is told; the custodian too when the maximum moved. */
  private async recordEdited(
    tx: TClient,
    row: TCashSourceRow,
    user: IAuthUser,
    changed: string[],
  ): Promise<string[]> {
    const company = await tx.company.findUniqueOrThrow({
      where: { id: row.companyId },
      select: { name: true },
    });
    const actor = await tx.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { name: true },
    });
    const role = await this.permissions.findGrantingRoleName(
      user.id,
      row.companyId,
      composePermissionCode(EAuditModule.Fin02, EPermissionAction.Update),
      tx,
    );
    const isMaxBalanceOnly = changed.length === 1 && changed[0] === 'maxCashBalance';
    const recipients = await this.recipients.findForCatalogueChange(tx, row.companyId, user.id);
    const noticeIds = await this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.CashSourceChangedControl,
      payload: {
        actor: role ? `${actor.name} (${role})` : actor.name,
        at: new Date().toISOString(),
        sourceCode: row.code,
        companyName: company.name,
        isMaxBalanceOnly,
      },
    });
    if (changed.includes('maxCashBalance')) {
      const seen = await this.permissions.findCompaniesWithCell(
        tx,
        [row.custodianUserId],
        FIN02_VIEW,
      );
      noticeIds.push(
        await this.notifications.record(tx, {
          recipientUserId: row.custodianUserId,
          kind: ENotificationKind.CashSourceMaxBalanceChanged,
          payload: {
            sourceCode: row.code,
            companyName: company.name,
            canViewCatalog: seen.get(row.custodianUserId)?.has(row.companyId) ?? false,
          },
        }),
      );
    }
    return noticeIds;
  }
}
