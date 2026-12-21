import {
  composePermissionCode,
  EAuditModule,
  ELedgerCheckType,
  EPermissionAction,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { displayCompanyName } from '../../common/rules/company-name';
import { fromDateColumn } from '../../database/date-column';
import { PermissionsService } from '../access-control/permissions.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind, TLedgerCheckWork } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';

type TTx = Prisma.TransactionClient;

const { Fin02, Fin13 } = EAuditModule;
const { ConfirmDifference } = EPermissionAction;

/** Enough to start looking; the rest is counted. */
const ENTRY_NUMBERS_SHOWN = 10;

/** Who a control notice says acted, for someone whose role was taken away meanwhile. */
const UNKNOWN_ROLE = 'Người dùng';

export interface IRunNoticeFacts {
  companyId: string;
  startedAt: Date;
}

export interface IDiscrepanciesFound extends IRunNoticeFacts {
  discrepancyCount: number;
  periodIds: readonly string[];
  /** A recalculation tells the director by its own notice, with the number of lines left. */
  tellDirector: boolean;
}

export interface IDiscrepancyResolvedFacts extends IRunNoticeFacts {
  actorId: string;
  at: Date;
  periodId: string;
}

export interface IRecalculatedFacts {
  companyId: string;
  actorId: string;
  at: Date;
  remainingCount: number;
}

export interface ITamperingFacts {
  companyId: string;
  checkType: ELedgerCheckType;
  periodIds: readonly string[];
  detectedAt: Date;
  lastMatchedAt: Date | null;
  /** The numbers of the entries that differ, or of those missing. */
  entryNumbers: string[];
  /** Who pressed "Kiểm tra sổ"; `null` when the night found it. */
  actorId: string | null;
}

/**
 * The notices of UC 4.13 and QT-31 f (FIN-13 Bảng 3.1 rows 10 to 13 and 15, 17, 18), recorded in the
 * transaction of what they report. They hold counts, months and entry numbers, never an amount nor
 * what a person wrote. Row 16, to the chief accountant, is the notice FIN-21 sends as it opens the
 * incident (data-design section 7).
 */
@Injectable()
export class LedgerCheckNoticesService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly recipients: ControlRecipientsService,
    private readonly permissions: PermissionsService,
  ) {}

  async recordDiscrepancies(tx: TTx, facts: IDiscrepanciesFound): Promise<string[]> {
    const { companyId, discrepancyCount } = facts;
    const payload = {
      companyName: await this.findCompanyName(tx, companyId),
      startedAt: facts.startedAt.toISOString(),
      discrepancyCount,
      months: await this.findMonths(tx, facts.periodIds),
    };
    const directors = facts.tellDirector
      ? await this.recipients.findForCompanyChange(tx, companyId, [])
      : [];
    const holders = await this.permissions.findAccountingHolders(
      tx,
      companyId,
      Fin13,
      ConfirmDifference,
    );
    return [
      ...(await this.notifications.recordForAll(tx, directors, {
        kind: ENotificationKind.ReconciliationDiscrepancyControl,
        payload,
      })),
      ...(await this.notifications.recordForAll(tx, holders, {
        kind: ENotificationKind.ReconciliationDiscrepancy,
        payload,
      })),
    ];
  }

  async recordResolved(tx: TTx, facts: IDiscrepancyResolvedFacts): Promise<string[]> {
    const { companyId, actorId } = facts;
    return this.notifications.recordForAll(
      tx,
      await this.recipients.findForCompanyChange(tx, companyId, [actorId]),
      {
        kind: ENotificationKind.DiscrepancyResolvedControl,
        payload: {
          actor: await this.findActorTitle(tx, actorId, companyId),
          at: facts.at.toISOString(),
          companyName: await this.findCompanyName(tx, companyId),
          startedAt: facts.startedAt.toISOString(),
          months: await this.findMonths(tx, [facts.periodId]),
        },
      },
    );
  }

  async recordRecalculated(tx: TTx, facts: IRecalculatedFacts): Promise<string[]> {
    const { companyId, actorId } = facts;
    return this.notifications.recordForAll(
      tx,
      await this.recipients.findForCompanyChange(tx, companyId, [actorId]),
      {
        kind: ENotificationKind.BalanceRecalculatedControl,
        payload: {
          actor: await this.findActorTitle(tx, actorId, companyId),
          at: facts.at.toISOString(),
          companyName: await this.findCompanyName(tx, companyId),
          remainingCount: facts.remainingCount,
        },
      },
    );
  }

  /** Bảng 3.1 rows 13 and 17: the administrators learn no entry number (QT-59 c). */
  async recordTampering(tx: TTx, facts: ITamperingFacts): Promise<string[]> {
    const { companyId, checkType, entryNumbers, actorId } = facts;
    const actor =
      actorId === null
        ? undefined
        : await this.findActorTitle(tx, actorId, companyId, EPermissionAction.View, Fin02);
    const common = {
      companyName: await this.findCompanyName(tx, companyId),
      checkType,
      months: await this.findMonths(tx, facts.periodIds),
      detectedAt: facts.detectedAt.toISOString(),
    };
    return [
      ...(await this.notifications.recordForAll(
        tx,
        await this.recipients.findForCompanyChange(tx, companyId, []),
        {
          kind: ENotificationKind.LedgerTamperControl,
          payload: {
            ...common,
            entryNumbers: entryNumbers.slice(0, ENTRY_NUMBERS_SHOWN),
            moreCount: Math.max(entryNumbers.length - ENTRY_NUMBERS_SHOWN, 0),
            actor,
          },
        },
      )),
      ...(await this.notifications.recordForAll(
        tx,
        await this.recipients.findAdministrators(tx, companyId),
        {
          kind: ENotificationKind.LedgerTamperAdmin,
          payload: { ...common, lastMatchedAt: facts.lastMatchedAt?.toISOString() ?? null },
        },
      )),
    ];
  }

  async recordRunFailed(
    tx: TTx,
    { companyId, startedAt }: IRunNoticeFacts,
    work: TLedgerCheckWork,
  ): Promise<string[]> {
    return this.notifications.recordForAll(
      tx,
      await this.recipients.findChiefAccountants(tx, companyId),
      {
        kind: ENotificationKind.ReconciliationRunFailed,
        payload: {
          companyName: await this.findCompanyName(tx, companyId),
          startedAt: startedAt.toISOString(),
          work,
        },
      },
    );
  }

  /** Once their transaction is saved. */
  dispatch(noticeIds: string[]): void {
    this.notifications.dispatchAll(noticeIds);
  }

  async findCompanyName(tx: TTx, companyId: string): Promise<string> {
    return displayCompanyName(
      await tx.company.findUniqueOrThrow({
        where: { id: companyId },
        select: { name: true, shortName: true },
      }),
    );
  }

  /** The months, `YYYY-MM` and oldest first, a notice names the periods by. */
  private async findMonths(tx: TTx, periodIds: readonly string[]): Promise<string[]> {
    const periods = await tx.accountingPeriod.findMany({
      where: { id: { in: [...new Set(periodIds)] } },
      orderBy: { startDate: 'asc' },
      select: { startDate: true },
    });
    return periods.map(({ startDate }) => fromDateColumn(startDate).slice(0, 7));
  }

  /** "Kế toán trưởng vừa …": the role that let them do it. */
  async findActorTitle(
    tx: TTx,
    actorId: string,
    companyId: string,
    action: EPermissionAction = ConfirmDifference,
    module: EAuditModule = Fin13,
  ): Promise<string> {
    const code = composePermissionCode(module, action);
    const role = await this.permissions.findGrantingRoleName(actorId, companyId, code, tx);
    return role ?? UNKNOWN_ROLE;
  }
}
