import { useTranslation } from 'react-i18next';

import { Card, cn } from '@mindra-ui';

import { formatMoment } from '../format';
import { CardHead } from './card-head';
import styles from './reconciliation.module.css';
import { useLineLabels } from './use-line-labels';

import type { IReconciliationRun } from '@finny/shared';

/**
 * "Lượt tính lại …" (Figma 747:53914): who recalculated the balances, and why. The id of the run is
 * what 12a asks to send to the development team.
 */
export const RecalculationRunCard = ({ run }: { run: IReconciliationRun }) => {
  const { t } = useTranslation('reconciliation');
  const { getActor } = useLineLabels();
  const pairs = [
    ['kind', t(`kind.${run.kind}`)],
    ['triggeredBy', getActor(run.triggeredBy)],
    ['note', run.note ?? ''],
    ['id', run.id],
  ] as const;

  return (
    <Card className={styles.listCard}>
      <CardHead title={t('recalculationRun.title', { time: formatMoment(run.startedAt) })} />
      <dl className={styles.pairs}>
        {pairs.map(([name, value]) => (
          <div key={name} className={styles.pair}>
            <dt className={cn(styles.pairLabel, 'mindra-text-xs-regular')}>
              {t(`recalculationRun.${name}`)}
            </dt>
            <dd className={cn(styles.pairValue, 'mindra-text-sm-regular')}>{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
};
