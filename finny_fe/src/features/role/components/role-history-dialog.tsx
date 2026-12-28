import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { EMPTY_HISTORY_RANGE, RecordHistoryPanel } from '@/features/record-history';
import { useRoleNames } from '@/lib';
import { Button, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import { formatRoleHistoryEntry } from '../history-format';
import { useRoleHistoryQuery } from '../hooks';
import styles from './role-matrix.module.css';

import type { IRoleSummary } from '@finny/shared';

interface IRoleHistoryDialogProps {
  summary: IRoleSummary;
  onClose: () => void;
}

/**
 * "Lịch sử thay đổi" of a role (FIN-01 UC 4.11 step 7), laid out as the one of a department (Figma
 * 824:15244): the edits of its name and description, and each cell switched.
 */
export const RoleHistoryDialog = ({ summary, onClose }: IRoleHistoryDialogProps) => {
  const { t } = useTranslation('role');
  const { nameOf } = useRoleNames();
  const [range, setRange] = useState(EMPTY_HISTORY_RANGE);
  const query = useRoleHistoryQuery(summary.role, range);

  return (
    <Dialog open className={styles.historyDialog} onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle className={styles.wrap}>
          {t('history.title', { role: nameOf(summary.role, summary.name) })}
        </DialogTitle>
      </DialogHeader>
      <RecordHistoryPanel
        formatEntry={(entry) => formatRoleHistoryEntry(entry, t)}
        onRangeChange={setRange}
        query={query}
        range={range}
      />
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('history.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
