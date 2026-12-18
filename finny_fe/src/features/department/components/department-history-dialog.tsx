import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import {
  Button,
  DataGrid,
  DateRange,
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

import type { IHistoryRange } from '@/lib';

interface IDepartmentHistoryDialogProps {
  department: IDepartment;
  isOpen: boolean;
  onClose: () => void;
}

interface IDepartmentHistoryTableProps {
  id: string;
  range: IHistoryRange;
}

/** The newest changes in the range, a first page of 50: the design draws no pagination. */
const DepartmentHistoryTable = ({ id, range }: IDepartmentHistoryTableProps) => {
  const { t } = useTranslation('department');
  const { data, error } = useDepartmentHistoryQuery(id, range);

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

/** "Từ ngày" and "Đến ngày" over the table (Figma 824:15244); empty leaves that side open. */
const DepartmentHistoryRange = ({ id }: { id: string }) => {
  const { t } = useTranslation(['department', 'common']);
  const [range, setRange] = useState<IHistoryRange>({ from: null, to: null });

  return (
    <>
      <DateRange
        fromLabel={t('history.from', { ns: 'common' })}
        onValueChange={setRange}
        pickerLabel={t('history.pickDate', { ns: 'common' })}
        toLabel={t('history.to', { ns: 'common' })}
        value={range}
      />
      <DepartmentHistoryTable id={id} range={range} />
    </>
  );
};

/** "Lịch sử thay đổi" of a department (FIN-01 UC 4.7, step 7; Figma 824:15244), newest first. */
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
      <DepartmentHistoryRange id={department.id} />
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('history.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
