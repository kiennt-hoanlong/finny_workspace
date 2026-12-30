import { useTranslation } from 'react-i18next';

import { formatVnMomentText } from '@/lib';
import { DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatComparedRecord, formatHistoryComparison } from '../partner-history-format';
import styles from './partner-history-dialog.module.css';
import { PartnerReadDialog } from './partner-read-dialog';

import type { IPartnerHistoryEntry } from '@finny/shared';

interface IPartnerHistoryDialogProps {
  entry: IPartnerHistoryEntry;
  onClose: () => void;
}

/**
 * What a change did, before and after (UC 4.3 step 3, FIN-21 UC-03 step 3; Figma 3427:693444): when,
 * by whom, on which record, then "Trường", "Trước", "Sau", a line per field it touched. The settings
 * of a company the user may not see say why their values are not there (MSG-CHUNG-56).
 */
export const PartnerHistoryDialog = ({ entry, onClose }: IPartnerHistoryDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const record = formatComparedRecord(entry, t);
  const details = [
    entry.actorName ?? tCommon('history.system'),
    t(`history.act.${entry.act}`),
    ...(record === null ? [] : [record]),
  ];

  return (
    <PartnerReadDialog
      details={details.join(' · ')}
      onClose={onClose}
      title={t('history.compareTitle', { time: formatVnMomentText(entry.occurredAt) })}
    >
      {entry.changes === null ? (
        <p className={styles.hidden}>{tCommon('history.valuesHidden')}</p>
      ) : (
        <DataGrid className={styles.grid}>
          <GridHead>
            <GridRow>
              <GridHeaderCell>{t('history.column.field')}</GridHeaderCell>
              <GridHeaderCell>{tCommon('history.column.before')}</GridHeaderCell>
              <GridHeaderCell>{tCommon('history.column.after')}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {formatHistoryComparison(entry, entry.changes, t).map(
              ({ field, label, before, after }) => (
                <GridRow key={field}>
                  <GridCell>{label}</GridCell>
                  <GridCell>{before}</GridCell>
                  <GridCell>{after}</GridCell>
                </GridRow>
              ),
            )}
          </GridBody>
        </DataGrid>
      )}
    </PartnerReadDialog>
  );
};
