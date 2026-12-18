import {
  EApiErrorCode,
  ELedgerCheckType,
  EReconciliationRunKind,
  EReconciliationRunStatus,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatMonth } from '@/features/journal';
import { getErrorTextKey, hasErrorCode } from '@/lib';

import { formatIncidentPeriod, formatMoment, formatRunDay } from '../format';

import type { IReconciliationRun, IReconciliationRunDetail } from '@finny/shared';

import type { TCalloutTone } from '@mindra-ui';

import type { TRecalculation } from '../use-recalculation';

export interface IScreenCallout {
  tone: TCalloutTone;
  title: string;
  body?: string;
}

/** `2027-01`, as an open incident names its period. */
const INCIDENT_MONTH = /^\d{4}-\d{2}$/;

const isCheckType = (value: string | undefined): value is ELedgerCheckType =>
  Object.values(ELedgerCheckType).some((type) => type === value);

/**
 * The one notice at the top of the screen (Figma 385:1426), by what matters most: why a
 * recalculation was refused (11a, QT-76 f), then the recalculation this screen started while it
 * runs or once it failed (11b), then what the run on screen says (bước 1, 12, 12a).
 */
export const useScreenCallout = (
  { error, watchedRun }: Pick<TRecalculation, 'error' | 'watchedRun'>,
  run: IReconciliationRunDetail | undefined,
): IScreenCallout | null => {
  const { t } = useTranslation(['reconciliation', 'journal', 'common']);
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  const ofRefusal = (): IScreenCallout => {
    if (hasErrorCode(error, EApiErrorCode.RecalculationRunning)) {
      return { tone: 'warning', title: t('callout.alreadyRunning', { company }) };
    }
    const title = t('callout.blocked.title');
    if (hasErrorCode(error, EApiErrorCode.LedgerIncidentOpen)) {
      const [check, month] = error.mentions;
      const isNamed = isCheckType(check) && month !== undefined && INCIDENT_MONTH.test(month);
      const body = isNamed
        ? t(`callout.blocked.${check}`, { company, period: formatIncidentPeriod(month) })
        : t('callout.blocked.other', { company });
      return { tone: 'destructive', title, body };
    }
    const body = hasErrorCode(error, EApiErrorCode.LedgerBusy)
      ? t('journal:errors.LEDGER_BUSY')
      : t(`common:${getErrorTextKey(error)}`);
    return { tone: 'destructive', title, body };
  };

  const ofRecalculation = (recalculation: IReconciliationRun): IScreenCallout | null => {
    if (recalculation.status === EReconciliationRunStatus.Running) {
      return {
        tone: 'info',
        title: t('callout.running.title', { company }),
        body: t('callout.running.body'),
      };
    }
    if (recalculation.status === EReconciliationRunStatus.Failed) {
      return {
        tone: 'destructive',
        title: t('callout.failed.title'),
        body: t('callout.failed.body'),
      };
    }
    return null;
  };

  const ofDoneRecalculation = (done: IReconciliationRunDetail): IScreenCallout => {
    const remaining = done.discrepancyCount ?? 0;
    if (remaining > 0) {
      return {
        tone: 'warning',
        title: t('callout.remaining.title', { count: remaining }),
        body: t('callout.remaining.body'),
      };
    }
    return {
      tone: 'success',
      title: t('callout.recalculated.title', { company }),
      body: t('callout.recalculated.body', {
        time: formatMoment(done.startedAt),
        count: done.closedDiscrepancyCount,
      }),
    };
  };

  const ofRun = (shown: IReconciliationRunDetail): IScreenCallout | null => {
    if (shown.kind === EReconciliationRunKind.Recalculation) {
      return shown.status === EReconciliationRunStatus.Done
        ? ofDoneRecalculation(shown)
        : ofRecalculation(shown);
    }
    if (shown.openDiscrepancyCount === 0) return null;
    const periods = shown.openPeriods.map(({ startDate }) => formatMonth(startDate)).join(', ');
    return {
      tone: 'warning',
      title: t('callout.found.title', {
        day: formatRunDay(shown),
        count: shown.discrepancyCount ?? shown.openDiscrepancyCount,
      }),
      body: [t('callout.found.notified'), periods ? t('callout.found.periods', { periods }) : '']
        .filter(Boolean)
        .join(' '),
    };
  };

  if (error) return ofRefusal();
  const watching = watchedRun ? ofRecalculation(watchedRun) : null;
  if (watching) return watching;
  return run ? ofRun(run) : null;
};
