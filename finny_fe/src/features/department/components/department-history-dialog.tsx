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
  Skeleton,
} from '@mindra-ui';

import { formatHistoryValue, getHistoryChangeKey } from '../format';
import { useDepartmentHistoryQuery } from '../hooks';
import styles from './department.module.css';

import type { IDepartment } from '@finny/shared';

interface IDepartmentHistoryDialogProps {
  department: IDepartment;
  isOpen: boolean;
  onClose: () => void;
}

/** The newest changes, a first page of 50: the design draws no pagination and no date filter. */
const DepartmentHistoryTable = ({ id }: { id: string }) => {
  const { t } = useTranslation('department');
  const { data, error } = useDepartmentHistoryQuery(id);

  if (error) throw error;
  if (!data) return <Skeleton aria-busy="true" className={styles.skeleton} />;
  return (
    <div className={styles.historyFrame}>
      <DataGrid>
        <GridHead>
          <GridRow>
            <GridHeaderCell>{t('history.column.at')}</GridHeaderCell>
            <GridHeaderCell>{t('history.column.actor')}</GridHeaderCell>
            <GridHeaderCell>{t('history.column.change')}</GridHeaderCell>
            <GridHeaderCell>{t('history.column.before')}</GridHeaderCell>
            <GridHeaderCell>{t('history.column.after')}</GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {data.items.map((entry) => {
            const changeKey = getHistoryChangeKey(entry);
            const after = formatHistoryValue(entry.after);
            return (
              <GridRow key={entry.id}>
                <GridCell>{formatVnDateTime(new Date(entry.occurredAt))}</GridCell>
                <GridCell>{entry.actorName}</GridCell>
                <GridCell>{changeKey ? t(changeKey) : null}</GridCell>
                <GridCell>{formatHistoryValue(entry.before)}</GridCell>
                <GridCell>
                  {entry.parentName
                    ? t('history.createdUnder', { record: after, parent: entry.parentName })
                    : after}
                </GridCell>
              </GridRow>
            );
          })}
        </GridBody>
      </DataGrid>
    </div>
  );
};

/** "Lịch sử thay đổi" of a department (FIN-01 UC 4.7, step 7; Figma 739:97278), newest first. */
export const DepartmentHistoryDialog = ({
  department,
  isOpen,
  onClose,
}: IDepartmentHistoryDialogProps) => {
  const { t } = useTranslation('department');

  return (
    <Dialog className={styles.historyDialog} onOpenChange={onClose} open={isOpen}>
      <DialogHeader>
        <DialogTitle className={styles.wrapText}>
          {t('history.title', { code: department.code, name: department.name })}
        </DialogTitle>
        <DialogDescription>{t('history.description')}</DialogDescription>
      </DialogHeader>
      <DepartmentHistoryTable id={department.id} />
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('history.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
