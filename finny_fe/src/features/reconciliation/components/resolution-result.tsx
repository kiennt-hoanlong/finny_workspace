import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatMoment } from '../format';
import styles from './reconciliation.module.css';
import { useLineLabels } from './use-line-labels';

import type { IBalanceDiscrepancy } from '@finny/shared';
import type { ReactNode } from 'react';

interface IResolutionResultProps {
  /** How the lines were closed; "Chưa xử lý" while they wait. */
  outcome: string;
  /** Of a line someone marked. Nobody handled a line a run closed (UC 4.13, "Luôn đúng"). */
  marking?: Pick<IBalanceDiscrepancy, 'resolvedBy' | 'resolvedAt' | 'note'>;
  /** The evidence files of the marking, when it has some. */
  files?: ReactNode;
}

/** "Kết quả xử lý" and "Người xử lý" of a line (Figma 3424:639303, 3424:639315). */
export const ResolutionResult = ({ outcome, marking, files }: IResolutionResultProps) => {
  const { t } = useTranslation('reconciliation');
  const { getActor } = useLineLabels();
  const resolver = marking
    ? t('result.by', {
        name: getActor(marking.resolvedBy),
        time: formatMoment(marking.resolvedAt),
      })
    : t('result.nobody');
  const pairs = [
    ['label', outcome],
    ['resolver', resolver],
    ...(marking?.note ? ([['note', marking.note]] as const) : []),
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
