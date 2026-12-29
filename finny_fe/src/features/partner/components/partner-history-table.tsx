import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatHistorySummary } from '../partner-history-format';
import styles from './partner-history-card.module.css';

import type { IPartnerHistoryEntry } from '@finny/shared';

export interface IPartnerHistoryListProps {
  entries: IPartnerHistoryEntry[];
  /** Opens the table of the change, before and after. */
  onSelect: (entry: IPartnerHistoryEntry) => void;
}

/** The changes from a tablet up (design 4.3): pressing a row opens what it changed. */
export const PartnerHistoryTable = ({ entries, onSelect }: IPartnerHistoryListProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.at}>{tCommon('history.column.at')}</GridHeaderCell>
          <GridHeaderCell className={styles.actor}>
            {tCommon('history.column.actor')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.act}>{t('history.column.act')}</GridHeaderCell>
          <GridHeaderCell>{t('history.column.changes')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {entries.map((entry) => {
          const time = formatVnDateTime(new Date(entry.occurredAt));
          return (
            <GridRow key={entry.id} onClick={() => onSelect(entry)}>
              <GridCell>
                <button
                  aria-label={t('history.open', { time })}
                  className={styles.pick}
                  onClick={() => onSelect(entry)}
                  type="button"
                >
                  {time}
                </button>
              </GridCell>
              <GridCell>{entry.actorName ?? tCommon('history.system')}</GridCell>
              <GridCell>{t(`history.act.${entry.act}`)}</GridCell>
              <GridCell>
                <span className={styles.changes}>{formatHistorySummary(entry, t, tCommon)}</span>
              </GridCell>
            </GridRow>
          );
        })}
      </GridBody>
    </DataGrid>
  );
};
