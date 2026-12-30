import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { cn } from '@mindra-ui';

import { formatHistorySummary } from '../partner-history-format';
import styles from './partner-history-card.module.css';

import type { IPartnerHistoryListProps } from './partner-history-table';

/**
 * The changes on a phone (Figma 736:306760): an item each instead of a grid row, what changed
 * first, then "12/01/2027 10:00 · Kế toán trưởng · Gộp".
 */
export const PartnerHistoryItems = ({ entries, onSelect }: IPartnerHistoryListProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');

  return (
    <ul className={styles.list}>
      {entries.map((entry) => {
        const details = [
          formatVnDateTime(new Date(entry.occurredAt)),
          entry.actorName ?? tCommon('history.system'),
          t(`history.act.${entry.act}`),
        ];
        return (
          <li key={entry.id} className={styles.item}>
            <button className={styles.itemButton} onClick={() => onSelect(entry)} type="button">
              <span className={cn(styles.changes, 'mindra-text-sm-medium')}>
                {formatHistorySummary(entry, t, tCommon)}
              </span>
              <span className={cn(styles.details, 'mindra-text-xs-regular')}>
                {details.join(' · ')}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
};
