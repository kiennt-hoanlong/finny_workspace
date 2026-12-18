import {
  EDiscrepancyStatus,
  EReconciliationRunKind,
  EReconciliationRunStatus,
} from '@finny/shared';

import { formatMonth } from '@/features/journal';
import { formatVnDate, formatVnDateTime } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import type { IBalanceDiscrepancy, IReconciliationRun, IReconciliationRunRef } from '@finny/shared';

/** `2027-01`, as an open incident names its period, written `01/2027`. */
export const formatIncidentPeriod = (month: string): string => formatMonth(`${month}-01`);

/** The day a run started, in Vietnam time: `28/01/2027`. */
export const formatRunDay = ({ startedAt }: Pick<IReconciliationRunRef, 'startedAt'>): string =>
  formatVnDate(new Date(startedAt));

/** A moment of a run or of a line: `29/01/2027 09:12`. `null` is written empty. */
export const formatMoment = (moment: string | null): string =>
  moment === null ? '' : formatVnDateTime(new Date(moment));

/** An amount of the books, without a currency: `35.400.000`. A difference keeps its sign. */
export const formatAmount = (amount: number): string => formatVnNumber(amount, 0);

/** The lines a recalculation closed are its result once it is done and nothing differs any more. */
export const listsClosedLines = ({ kind, status, discrepancyCount }: IReconciliationRun): boolean =>
  kind === EReconciliationRunKind.Recalculation &&
  status === EReconciliationRunStatus.Done &&
  discrepancyCount === 0;

/** A line that still waits for "Đánh dấu đã xử lý" or for a recalculation. */
export const isOpenLine = ({ status }: Pick<IBalanceDiscrepancy, 'status'>): boolean =>
  status === EDiscrepancyStatus.Open;
