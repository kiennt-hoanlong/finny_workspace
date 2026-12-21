import { ELockStatus, IAccountingPeriodView, IFiscalYearView } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** `IFiscalYearView` before it is written as JSON, where the moment becomes a string. */
export interface IFiscalYearViewRow extends Omit<IFiscalYearView, 'updatedAt'> {
  updatedAt: Date;
}

export interface IAccountingPeriodViewRow extends Omit<IAccountingPeriodView, 'lockedAt'> {
  lockedAt: Date | null;
}

const FILE_SELECT = {
  id: true,
  fileName: true,
  sizeBytes: true,
} as const satisfies Prisma.StoredFileSelect;

/** The columns a fiscal year view is built from; the periods give the counts and the locks. */
export const FISCAL_YEAR_SELECT = {
  id: true,
  companyId: true,
  year: true,
  startDate: true,
  endDate: true,
  status: true,
  taxNoticeNo: true,
  taxNoticeDate: true,
  taxNoticeFile: { select: FILE_SELECT },
  fsIssuedOn: true,
  fsFile: { select: FILE_SELECT },
  updatedAt: true,
  periods: { select: { status: true, _count: { select: { lockEvents: true } } } },
} as const satisfies Prisma.FiscalYearSelect;

export type TFiscalYearRow = Prisma.FiscalYearGetPayload<{ select: typeof FISCAL_YEAR_SELECT }>;

export const ACCOUNTING_PERIOD_SELECT = {
  id: true,
  number: true,
  startDate: true,
  endDate: true,
  status: true,
  isPreLocked: true,
  lockedBy: { select: { name: true } },
  lockedAt: true,
} as const satisfies Prisma.AccountingPeriodSelect;

export type TAccountingPeriodRow = Prisma.AccountingPeriodGetPayload<{
  select: typeof ACCOUNTING_PERIOD_SELECT;
}>;

/** A `date` column comes back as midnight UTC of its day. */
export const toDay = (date: Date): string => date.toISOString().slice(0, 10);

export const fromDay = (day: string): Date => new Date(`${day}T00:00:00Z`);

const toDayOrNull = (date: Date | null): string | null => (date === null ? null : toDay(date));

/** The company's first year, the only one that shows "Kỳ đầu tiên dùng Finny". */
export interface IFirstYear {
  id: string | null;
  firstPeriodStart: Date | null;
}

/** QT-15 c: a period locked or reopened once; one locked from the start has no history. */
export const hasLockHistory = ({ periods }: Pick<TFiscalYearRow, 'periods'>): boolean =>
  periods.some(({ _count }) => _count.lockEvents > 0);

export const toFiscalYearView = (year: TFiscalYearRow, first: IFirstYear): IFiscalYearViewRow => {
  const isFirstYear = year.id === first.id;
  const isLocked = hasLockHistory(year);
  return {
    id: year.id,
    year: year.year,
    startDate: toDay(year.startDate),
    endDate: toDay(year.endDate),
    status: year.status,
    periodCount: year.periods.length,
    lockedPeriodCount: year.periods.filter(({ status }) => status === ELockStatus.Locked).length,
    taxNoticeNo: year.taxNoticeNo,
    taxNoticeDate: toDayOrNull(year.taxNoticeDate),
    taxNoticeFile: year.taxNoticeFile,
    fsIssuedOn: toDayOrNull(year.fsIssuedOn),
    fsFile: year.fsFile,
    isFirstYear,
    firstPeriodStart: isFirstYear ? toDayOrNull(first.firstPeriodStart) : null,
    areDatesLocked: isLocked,
    isFirstPeriodLocked: isLocked,
    updatedAt: year.updatedAt,
  };
};

export const toAccountingPeriodView = ({
  lockedBy,
  ...period
}: TAccountingPeriodRow): IAccountingPeriodViewRow => ({
  ...period,
  startDate: toDay(period.startDate),
  endDate: toDay(period.endDate),
  lockedByName: lockedBy?.name ?? null,
});
