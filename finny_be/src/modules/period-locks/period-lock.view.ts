import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  IAccountingPeriodListItem,
  IAccountingPeriodRights,
  IPendingPeriodReopen,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';

/** The columns of a period UC 4.4 reads. */
export const PERIOD_SELECT = {
  id: true,
  companyId: true,
  fiscalYearId: true,
  number: true,
  startDate: true,
  endDate: true,
  status: true,
  isPreLocked: true,
  lockedAt: true,
  ledgerHash: true,
  lockedBy: { select: { name: true } },
  fiscalYear: { select: { year: true, fsIssuedOn: true, status: true } },
} as const satisfies Prisma.AccountingPeriodSelect;

export type TPeriodRow = Prisma.AccountingPeriodGetPayload<{ select: typeof PERIOD_SELECT }>;

/** A `date` column comes back as midnight UTC of its day. */
export const toDayOf = (date: Date): string => date.toISOString().slice(0, 10);

/** `IAccountingPeriodListItem` before it is written as JSON, where the moment becomes a string. */
export interface IAccountingPeriodListRow extends Omit<IAccountingPeriodListItem, 'lockedAt'> {
  lockedAt: Date | null;
}

export const toPeriodListRow = (
  period: TPeriodRow,
  pendingReopen: IPendingPeriodReopen | null,
  rights: IAccountingPeriodRights,
): IAccountingPeriodListRow => ({
  id: period.id,
  number: period.number,
  startDate: toDayOf(period.startDate),
  endDate: toDayOf(period.endDate),
  status: period.status,
  isPreLocked: period.isPreLocked,
  lockedByName: period.lockedBy?.name ?? null,
  lockedAt: period.lockedAt,
  ledgerHash: period.ledgerHash,
  pendingReopen,
  rights,
});

/** A line of the audit log about a period (FIN-21 Bảng 4.1b), as the lock or reopening left it. */
export const composePeriodEntry = (
  action: EAuditAction,
  period: Pick<TPeriodRow, 'id' | 'companyId'>,
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.AccountingPeriod,
  objectId: period.id,
  companyId: period.companyId,
  before,
  after,
});

/** QT-23: the year locked with its last period, or open again with a reopened one. */
export const composeYearStatusEntry = (
  year: { id: string; companyId: string },
  before: string,
  after: string,
): IAuditEntry => ({
  action: EAuditAction.Update,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.FiscalYear,
  objectId: year.id,
  companyId: year.companyId,
  before: { status: before },
  after: { status: after },
});
