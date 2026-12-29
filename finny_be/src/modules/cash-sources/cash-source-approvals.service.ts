import {
  composePermissionCode,
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalTargetType,
  EAuditAction,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { HttpStatus, Injectable, OnModuleInit } from '@nestjs/common';
import { CashSourceStatus, Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { vietnamDayString } from '../../common/jobs/daily-time';
import { lockRowForDecision } from '../../database/row-lock';
import { PermissionsService } from '../access-control/permissions.service';
import {
  ApprovalHandlerRegistry,
  IApprovalHandler,
  IStoredApproval,
} from '../approvals/approval-handlers';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { CashSourceBalanceService } from './cash-source-balance.service';
import { CashSourceReadsService } from './cash-source-reads.service';
import { CashSourceWritesService, composeCashSourceEntry } from './cash-source-writes.service';
import { TCashSourceRow } from './cash-source.view';

type TClient = Prisma.TransactionClient;

const FIN02_VIEW = composePermissionCode(EAuditModule.Fin02, EPermissionAction.View);

const notApplicable = (code: EApiErrorCode, mentions: string[]): AppException =>
  new AppException(HttpStatus.CONFLICT, code, 'The change cannot be applied now', { mentions });

/**
 * The four changes of a cash source waiting for the CEO (Bảng 4.9 dòng 1). Each checks again what
 * may have moved since it was sent (QT-37.2): the custodian, the account, the currency, the balance.
 */
@Injectable()
export class CashSourceApprovalsService implements OnModuleInit {
  constructor(
    private readonly registry: ApprovalHandlerRegistry,
    private readonly reads: CashSourceReadsService,
    private readonly writes: CashSourceWritesService,
    private readonly balance: CashSourceBalanceService,
    private readonly permissions: PermissionsService,
    private readonly approvals: ApprovalsService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit(): void {
    const {
      CashSourceCreate,
      CashSourceCustodianChange,
      CashSourceDeactivate,
      CashSourceReactivate,
    } = EApprovalRequestKind;
    this.registry.register(
      this.handler(CashSourceCreate, EPermissionAction.Create, {
        recheck: async (tx, row) =>
          (await this.custodianRefusal(tx, row, row.custodianUserId)) ??
          (await this.accountAndCurrencyRefusal(tx, row)),
        apply: async (tx, row, context) => {
          await this.moveStatus(tx, row, CashSourceStatus.ACTIVE, context);
          return [await this.recordAssigned(tx, row, row.custodianUserId)];
        },
        discard: async (tx, row, context) => {
          // QT-59 j: a refused or withdrawn creation leaves the catalogue; its code is free again.
          await tx.cashSource.delete({ where: { id: row.id } });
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
        },
      }),
    );
    this.registry.register(
      this.handler(CashSourceCustodianChange, EPermissionAction.Update, {
        // Issue #20: an inactive source keeps its custodian, a stop confirmed first included.
        recheck: async (tx, row, request) => {
          await lockRowForDecision(tx, 'cash_sources', row.id);
          return (
            this.statusRefusal(row, CashSourceStatus.ACTIVE) ??
            (await this.custodianRefusal(tx, row, this.newCustodianOf(request)))
          );
        },
        apply: async (tx, row, context, request) => {
          const custodianUserId = this.newCustodianOf(request);
          await tx.cashSource.update({ where: { id: row.id }, data: { custodianUserId } });
          await this.auditLog.record(
            tx,
            context,
            composeCashSourceEntry(
              EAuditAction.Update,
              row,
              { custodianUserId: row.custodianUserId },
              { custodianUserId },
            ),
          );
          return [
            await this.recordAssigned(tx, row, custodianUserId),
            await this.recordReleased(tx, row),
          ];
        },
      }),
    );
    this.registry.register(
      this.handler(CashSourceDeactivate, EPermissionAction.Delete, {
        recheck: async (tx, row) =>
          this.statusRefusal(row, CashSourceStatus.ACTIVE) ?? (await this.balanceRefusal(tx, row)),
        apply: async (tx, row, context, request) => {
          // QT-59 n, Xác nhận 2d: a stopped source keeps its custodian.
          const expired = await this.approvals.expirePending(tx, {
            kind: CashSourceCustodianChange,
            targetType: EApprovalTargetType.CashSource,
            targetKey: row.id,
          });
          const extraEntries = expired ? [expired.auditEntry] : [];
          await this.moveStatus(tx, row, CashSourceStatus.INACTIVE, context, extraEntries);
          return expired
            ? [await this.recordChangeExpired(tx, row, expired.requesterId, request.decidedAt)]
            : [];
        },
      }),
    );
    this.registry.register(
      this.handler(CashSourceReactivate, EPermissionAction.Delete, {
        recheck: async (tx, row) => {
          await lockRowForDecision(tx, 'cash_sources', row.id);
          return (
            this.statusRefusal(row, CashSourceStatus.INACTIVE) ??
            (await this.accountAndCurrencyRefusal(tx, row))
          );
        },
        apply: async (tx, row, context) => {
          await this.moveStatus(tx, row, CashSourceStatus.ACTIVE, context);
          return [];
        },
      }),
    );
  }

  /** A handler reading the source the request points at, in the decision's transaction. */
  private handler(
    kind: EApprovalRequestKind,
    requiredAction: EPermissionAction,
    steps: {
      recheck: (
        tx: TClient,
        row: TCashSourceRow,
        request: IStoredApproval,
      ) => Promise<AppException | null>;
      apply: (
        tx: TClient,
        row: TCashSourceRow,
        context: IAuditContext,
        request: IStoredApproval,
      ) => Promise<string[]>;
      discard?: (tx: TClient, row: TCashSourceRow, context: IAuditContext) => Promise<void>;
    },
  ): IApprovalHandler {
    const rowOf = (tx: TClient, request: IStoredApproval): Promise<TCashSourceRow> =>
      this.reads.findRow(tx, request.companyId ?? '', request.targetKey);
    return {
      kind,
      requiredAction,
      recheck: async (tx, request) => steps.recheck(tx, await rowOf(tx, request), request),
      apply: async (tx, request, context) =>
        steps.apply(tx, await rowOf(tx, request), context, request),
      discard: async (tx, request, context) => {
        if (steps.discard) {
          await steps.discard(tx, await rowOf(tx, request), context);
        }
      },
      findFileIds: async (tx, request) => {
        const row = await tx.cashSource.findUnique({
          where: { id: request.targetKey },
          select: { confirmationFileId: true },
        });
        return row?.confirmationFileId ? [row.confirmationFileId] : [];
      },
      findTargetId: async (tx, request) => {
        const row = await tx.cashSource.findUnique({
          where: { id: request.targetKey },
          select: { id: true },
        });
        return row?.id ?? null;
      },
    };
  }

  private newCustodianOf(request: IStoredApproval): string {
    const { custodianUserId } = request.data;
    if (typeof custodianUserId !== 'string') {
      throw new Error(`Custodian change ${request.id} names no custodian`);
    }
    return custodianUserId;
  }

  /** Issue #21 câu 1. */
  private async custodianRefusal(
    tx: TClient,
    row: TCashSourceRow,
    userId: string,
  ): Promise<AppException | null> {
    const facts = await this.reads.findCustodianFacts(tx, row.companyId, userId);
    if (facts.isEligible) {
      return null;
    }
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true } });
    return notApplicable(EApiErrorCode.ApprovalCustodianIneligible, [user.name, facts.companyName]);
  }

  /** Issue #21 câu 2, 3. */
  private async accountAndCurrencyRefusal(
    tx: TClient,
    row: TCashSourceRow,
  ): Promise<AppException | null> {
    if (!(await this.writes.isAccountUsable(tx, row.companyId, row.accountId))) {
      return notApplicable(EApiErrorCode.ApprovalAccountUnusable, [row.account.code]);
    }
    if (!(await this.writes.isCurrencyActive(tx, row.currencyCode))) {
      return notApplicable(EApiErrorCode.ApprovalCurrencyInactive, [row.currencyCode]);
    }
    return null;
  }

  /** Xác nhận 2c (QT-59 g): something was posted to it since the stop was asked for. */
  private async balanceRefusal(tx: TClient, row: TCashSourceRow): Promise<AppException | null> {
    return (await this.balance.isSettledForDecision(tx, row))
      ? null
      : notApplicable(EApiErrorCode.ApprovalCashSourceHasBalance, [row.code]);
  }

  /** FIN-01 mục 6 dòng 12: the source is no longer in the status the change starts from. */
  private statusRefusal(row: TCashSourceRow, expected: CashSourceStatus): AppException | null {
    return row.status === expected
      ? null
      : notApplicable(EApiErrorCode.CashSourceStatusChanged, [row.code]);
  }

  private async moveStatus(
    tx: TClient,
    row: TCashSourceRow,
    status: CashSourceStatus,
    context: IAuditContext,
    extraEntries: readonly IAuditEntry[] = [],
  ): Promise<void> {
    await tx.cashSource.update({ where: { id: row.id }, data: { status } });
    await this.auditLog.record(tx, context, [
      composeCashSourceEntry(EAuditAction.Update, row, { status: row.status }, { status }),
      ...extraEntries,
    ]);
  }

  private async companyName(tx: TClient, companyId: string): Promise<string> {
    const company = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { name: true },
    });
    return company.name;
  }

  /** FIN-02 Bảng 3.1 dòng 20 (QT-80 g). */
  private async recordAssigned(tx: TClient, row: TCashSourceRow, userId: string): Promise<string> {
    const seen = await this.permissions.findCompaniesWithCell(tx, [userId], FIN02_VIEW);
    return this.notifications.record(tx, {
      recipientUserId: userId,
      kind: ENotificationKind.CashSourceCustodianAssigned,
      payload: {
        sourceCode: row.code,
        companyName: await this.companyName(tx, row.companyId),
        fromDay: vietnamDayString(new Date()),
        canViewCatalog: seen.get(userId)?.has(row.companyId) ?? false,
      },
    });
  }

  /** FIN-02 Bảng 3.1 dòng 21. */
  private async recordReleased(tx: TClient, row: TCashSourceRow): Promise<string> {
    return this.notifications.record(tx, {
      recipientUserId: row.custodianUserId,
      kind: ENotificationKind.CashSourceCustodianReleased,
      payload: {
        sourceCode: row.code,
        companyName: await this.companyName(tx, row.companyId),
        fromDay: vietnamDayString(new Date()),
      },
    });
  }

  /** FIN-02 Bảng 3.1 dòng 28, with the moment the CEO confirmed the stop. */
  private async recordChangeExpired(
    tx: TClient,
    row: TCashSourceRow,
    requesterId: string,
    stoppedAt: Date | null,
  ): Promise<string> {
    return this.notifications.record(tx, {
      recipientUserId: requesterId,
      kind: ENotificationKind.CashSourceCustodianChangeExpired,
      payload: {
        sourceCode: row.code,
        companyName: await this.companyName(tx, row.companyId),
        at: (stoppedAt ?? new Date()).toISOString(),
      },
    });
  }
}
