import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatMoment } from '../format';
import styles from './reconciliation.module.css';
import { useLineLabels } from './use-line-labels';

import type { EDiscrepancyResolution, IUserRef } from '@finny/shared';
import type { ReactNode } from 'react';

interface IResolutionResultProps {
  resolution: EDiscrepancyResolution;
  /** Who closed the line; `null`: the system. */
  resolver: IUserRef | null;
  resolvedAt: string | null;
  /** What the person who marked the line wrote. */
  note?: string | null;
  /** The evidence files of the marking, when it has some. */
  files?: ReactNode;
}

/**
 * "Kết quả xử lý" and "Người xử lý" of a closed line (Figma 747:53914). A line a recalculation
 * closed has no resolver of its own (QT-58): whoever started the run stands for it.
 */
export const ResolutionResult = ({
  resolution,
  resolver,
  resolvedAt,
  note,
  files,
}: IResolutionResultProps) => {
  const { t } = useTranslation('reconciliation');
  const { getActor } = useLineLabels();
  const pairs = [
    ['label', t(`result.${resolution}`)],
    ['resolver', t('result.by', { name: getActor(resolver), time: formatMoment(resolvedAt) })],
    ...(note ? ([['note', note]] as const) : []),
  ] as const;

  return (
    <dl className={styles.pairs}>
      {pairs.map(([name, value]) => (
        <div key={name} className={styles.pair}>
          <dt className={cn(styles.pairLabel, 'mindra-text-xs-regular')}>{t(`result.${name}`)}</dt>
          <dd className={cn(styles.pairValue, 'mindra-text-sm-regular')}>{value}</dd>
        </div>
      ))}
      {files ? (
        <div className={styles.pair}>
          <dt className={cn(styles.pairLabel, 'mindra-text-xs-regular')}>{t('result.files')}</dt>
          <dd className={styles.pairValue}>{files}</dd>
        </div>
      ) : null}
    </dl>
  );
};
