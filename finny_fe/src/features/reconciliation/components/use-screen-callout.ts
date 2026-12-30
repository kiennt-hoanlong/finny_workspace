import { EApiErrorCode, EReconciliationRunKind, EReconciliationRunStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { getErrorTextKey, hasErrorCode } from '@/lib';

import { formatIncidentPeriod, formatMoment } from '../format';
import { useLineLabels } from './use-line-labels';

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

/**
 * The notice of a recalculation at the top of the screen, by what matters most: why one was refused
 * (10a, 11a), then the one this screen started while it runs or once it failed (11b), then what the
 * recalculation on screen says (bước 12, 12a). The run with open lines is told by `OpenRunNotice`.
 */
export const useScreenCallout = (
  { error, watchedRun }: Pick<TRecalculation, 'error' | 'watchedRun'>,
  run: IReconciliationRunDetail | undefined,
): IScreenCallout | null => {
  const { t } = useTranslation(['reconciliation', 'journal', 'common']);
  const { getClosingNote } = useLineLabels();
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  const ofRefusal = (): IScreenCallout => {
    if (hasErrorCode(error, EApiErrorCode.RecalculationRunning)) {
      return { tone: 'warning', title: t('callout.alreadyRunning', { company }) };
    }
    const title = t('callout.blocked.title');
    if (hasErrorCode(error, EApiErrorCode.LedgerIncidentOpen)) {
      // The incident of the earliest period; one tied to no period names none (11a).
      const [, month] = error.mentions;
      const body =
        month !== undefined && INCIDENT_MONTH.test(month)
          ? t('callout.blocked.inPeriod', { company, period: formatIncidentPeriod(month) })
          : t('callout.blocked.body', { company });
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
        note: getClosingNote(done),
      }),
    };
  };

  if (error) return ofRefusal();
  const watching = watchedRun ? ofRecalculation(watchedRun) : null;
  if (watching) return watching;
  if (run?.kind !== EReconciliationRunKind.Recalculation) return null;
  return run.status === EReconciliationRunStatus.Done
    ? ofDoneRecalculation(run)
    : ofRecalculation(run);
};
