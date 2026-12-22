import { EPeriodLockConditionCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useSessionQuery } from '@/features/auth';
import { getCompanyPath } from '@/features/company';
import { Badge, cn } from '@mindra-ui';

import {
  composeDraftEntriesPath,
  composeFiscalYearPath,
  composeReconciliationRunPath,
  INCIDENTS_PATH,
  SELECTED_PERIOD_PARAM,
} from '../config';
import { formatPeriodMention } from '../fiscal-year-view';
import { getConditionText } from '../period-error-text';
import styles from './fiscal-year.module.css';

import type { IBlockingPeriod, IPeriodLockCondition } from '@finny/shared';

interface IPeriodLockConditionsProps {
  conditions: IPeriodLockCondition[];
  /** The period and its fiscal year: where the drafts of 3b are listed. */
  periodId: string;
  year: number;
}

/** 3a (Figma 752:24272): the period still open, selected on the list of its year. */
const composeBlockingPeriodPath = ({ fiscalYearId, periodId }: IBlockingPeriod): string =>
  `${composeFiscalYearPath(fiscalYearId)}?${new URLSearchParams({ [SELECTED_PERIOD_PARAM]: periodId }).toString()}`;

/**
 * The six conditions of QT-66, numbered 1 to 6 (bước 4, 3i; Figma 743:99905, 752:24272): each
 * "Đạt" or "Chưa đạt", one not met with its sentence and the way to the place that fixes it. The
 * letters of the spec never show.
 */
export const PeriodLockConditions = ({
  conditions,
  periodId,
  year,
}: IPeriodLockConditionsProps) => {
  const { t } = useTranslation('fiscalYear');
  // 3f: the company of the period is the working one, named in its details (FIN-01).
  const companyId = useSessionQuery().data?.activeCompany?.id;

  return (
    <ul aria-label={t('periodLock.conditions')} className={styles.conditions}>
      {conditions.map((condition) => {
        const text = getConditionText(condition, t);
        const hasDraftsLink =
          !condition.isMet && condition.code === EPeriodLockConditionCode.NoDraftEntries;
        const blocking = condition.isMet ? undefined : condition.blockingPeriod;
        // 3d: the result of the run, when it finished with differences.
        const run =
          !condition.isMet && condition.reconciliation?.isFinished
            ? condition.reconciliation
            : undefined;
        // 3h (Figma 1475:266463): the incidents show on "Sổ Nhật ký chung" (pending BA).
        const hasIncidentLink =
          !condition.isMet && condition.code === EPeriodLockConditionCode.NoOpenIncident;
        const hasCompanyLink =
          !condition.isMet &&
          condition.code === EPeriodLockConditionCode.ChiefAccountantNamed &&
          companyId !== undefined;
        return (
          <li key={condition.code} className={styles.condition}>
            <span className="mindra-text-sm-regular">
              {t('periodLock.conditionLine', {
                number: condition.number,
                label: t(`periodLock.condition.${condition.code}`),
              })}
            </span>
            <Badge variant={condition.isMet ? 'success' : 'warning'}>
              {condition.isMet ? t('periodLock.met') : t('periodLock.unmet')}
            </Badge>
            {text ? (
              <span className={styles.conditionDetail}>
                <p className={cn(styles.conditionText, 'mindra-text-xs-regular')}>{text}</p>
                {blocking ? (
                  <Link
                    className={cn(styles.textLink, 'mindra-text-sm-regular')}
                    to={composeBlockingPeriodPath(blocking)}
                  >
                    {t('periodLock.openPeriod', { period: formatPeriodMention(blocking.period) })}
                  </Link>
                ) : null}
                {run ? (
                  <Link
                    className={cn(styles.textLink, 'mindra-text-sm-regular')}
                    to={composeReconciliationRunPath(run.runId)}
                  >
                    {t('periodLock.openReconciliation')}
                  </Link>
                ) : null}
                {hasIncidentLink ? (
                  <Link
                    className={cn(styles.textLink, 'mindra-text-sm-regular')}
                    to={INCIDENTS_PATH}
                  >
                    {t('periodLock.openIncident')}
                  </Link>
                ) : null}
                {hasCompanyLink ? (
                  <Link
                    className={cn(styles.textLink, 'mindra-text-sm-regular')}
                    to={getCompanyPath(companyId)}
                  >
                    {t('periodLock.openCompany')}
                  </Link>
                ) : null}
                {hasDraftsLink ? (
                  <Link
                    className={cn(styles.textLink, 'mindra-text-sm-regular')}
                    to={composeDraftEntriesPath(year, periodId)}
                  >
                    {t('periodLock.openDrafts')}
                  </Link>
                ) : null}
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
};
