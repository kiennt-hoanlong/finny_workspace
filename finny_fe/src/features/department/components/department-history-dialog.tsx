import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { EMPTY_HISTORY_RANGE, RecordHistoryPanel } from '@/features/record-history';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { formatDepartmentHistoryEntry } from '../history-format';
import { useDepartmentHistoryQuery } from '../hooks';
import styles from './department.module.css';

import type { IDepartment } from '@finny/shared';

interface IDepartmentHistoryDialogProps {
  department: IDepartment;
  isOpen: boolean;
  onClose: () => void;
}

/** Mounted with the dialog: every opening starts with both days empty and reads again. */
const DepartmentHistory = ({ id }: { id: string }) => {
  const { t } = useTranslation('department');
  const [range, setRange] = useState(EMPTY_HISTORY_RANGE);
  const query = useDepartmentHistoryQuery(id, range);

  return (
    <RecordHistoryPanel
      formatEntry={(entry) => formatDepartmentHistoryEntry(entry, t)}
      formatNote={null}
      onRangeChange={setRange}
      query={query}
      range={range}
    />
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
      <DepartmentHistory id={department.id} />
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('history.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
