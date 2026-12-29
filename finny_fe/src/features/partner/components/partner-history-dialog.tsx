import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import {
  Button,
  DataGrid,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { formatHistoryComparison, formatHistorySubject } from '../partner-history-format';
import styles from './partner-history-dialog.module.css';

import type { IPartnerHistoryChange, IPartnerHistoryEntry } from '@finny/shared';

/** "Trường", "Trước", "Sau": a line per field the change touched. */
const PartnerHistoryComparison = ({ changes }: { changes: IPartnerHistoryChange[] }) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('history.column.field')}</GridHeaderCell>
          <GridHeaderCell>{tCommon('history.column.before')}</GridHeaderCell>
          <GridHeaderCell>{tCommon('history.column.after')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {formatHistoryComparison(changes, t).map(({ field, label, before, after }) => (
          <GridRow key={field}>
            <GridCell>{label}</GridCell>
            <GridCell>{before}</GridCell>
            <GridCell>{after}</GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};

interface IPartnerHistoryDialogProps {
  entry: IPartnerHistoryEntry;
  onClose: () => void;
}

/**
 * What a change did, before and after (UC 4.3 step 3, FIN-21 UC-03 step 3; Figma 1475:223128):
 * when, by whom, on which record, then its fields. The settings of a company the user may not see
 * say why their values are not there (MSG-CHUNG-56).
 */
export const PartnerHistoryDialog = ({ entry, onClose }: IPartnerHistoryDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const time = formatVnDateTime(new Date(entry.occurredAt));
  const subject = formatHistorySubject(entry, t);
  const details = [
    entry.actorName ?? tCommon('history.system'),
    t(`history.act.${entry.act}`),
    ...(subject === null ? [] : [subject]),
  ];

  return (
    <Dialog open className={styles.dialog} onOpenChange={onClose}>
      <DialogHeader className={styles.header}>
        <DialogTitle>{t('history.compareTitle', { time })}</DialogTitle>
        <DialogDescription className={styles.details}>{details.join(' · ')}</DialogDescription>
      </DialogHeader>
      <div className={styles.body}>
        {entry.changes === null ? (
          <p className={styles.hidden}>{tCommon('history.valuesHidden')}</p>
        ) : (
          <PartnerHistoryComparison changes={entry.changes} />
        )}
      </div>
      <DialogFooter className={styles.footer}>
        <Button onClick={onClose} variant="outline">
          {t('history.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
