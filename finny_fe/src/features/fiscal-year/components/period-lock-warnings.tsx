import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { formatVnd } from '@/lib';
import { Callout, cn } from '@mindra-ui';

import { composeUnclassifiedCashPath } from '../config';
import { formatPeriodMention } from '../fiscal-year-view';
import styles from './fiscal-year.module.css';

import type { IPeriodLockPreview } from '@finny/shared';

/**
 * The yellow lines under the six conditions (Figma 743:99905, each split into title and line where
 * the frame splits the sentence of the spec), which never stop the lock: 4a, the
 * reopen request of the period before that the lock makes expire, "Khóa kỳ" confirming it; then
 * 4b, the cash lines left "Chưa phân loại" (QT-92), with the way to them on the line just below,
 * for a holder of View on FIN-13 only; then 4c, a line for each account of income, costs or results
 * the last period of a year leaves with a balance.
 */
export const PeriodLockWarnings = ({ preview }: { preview: IPeriodLockPreview }) => {
  const { t } = useTranslation('fiscalYear');
  const period = formatPeriodMention(preview.period);
  const { expiringReopen: expiring, unclassifiedCash: cash } = preview;

  return (
    <>
      {expiring ? (
        <Callout
          title={t('periodLock.expiryTitle', { previous: formatPeriodMention(expiring.period) })}
          tone="warning"
        >
          {t('periodLock.expiryNote', { period })}
        </Callout>
      ) : null}
      {cash ? (
        <Callout
          tone="warning"
          title={t('periodLock.unclassifiedTitle', {
            period,
            count: cash.count,
            total: formatVnd(cash.total, t),
          })}
        >
          {t('periodLock.unclassifiedNote')}
        </Callout>
      ) : null}
      {cash && preview.canOpenUnclassifiedCash ? (
        <Link
          className={cn(styles.textLink, 'mindra-text-sm-regular')}
          to={composeUnclassifiedCashPath(preview.periodId)}
        >
          {t('periodLock.openUnclassified')}
        </Link>
      ) : null}
      {preview.unsettledAccounts.map(({ accountId, code, balance }) => (
        <Callout
          key={accountId}
          title={t('periodLock.unsettledTitle', { code, balance: formatVnd(balance, t) })}
          tone="warning"
        >
          {t('periodLock.unsettledNote', { period })}
        </Callout>
      ))}
    </>
  );
};
