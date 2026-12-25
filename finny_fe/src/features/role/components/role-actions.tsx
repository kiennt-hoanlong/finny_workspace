import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import { EditRoleDialog } from './edit-role-dialog';
import { RoleHistoryDialog } from './role-history-dialog';
import styles from './role-matrix.module.css';

import type { IRoleSummary } from '@finny/shared';

interface IRoleActionsProps {
  summary: IRoleSummary;
  /** An administrator at the root company, working at an active one (QT-32, QT-16.2). */
  canEdit: boolean;
  /** Given the name of the role as it was saved. */
  onSaved: (name: string) => void;
}

/**
 * "Sửa" and "Lịch sử thay đổi" of the role on screen (FIN-01 UC 4.11; Figma 1475:288917), with the
 * dialogs they open. Both open over the matrix: the cells not saved stay as they are.
 */
export const RoleActions = ({ summary, canEdit, onSaved }: IRoleActionsProps) => {
  const { t } = useTranslation('role');
  const [openDialog, setOpenDialog] = useState<'edit' | 'history' | null>(null);
  const close = (): void => setOpenDialog(null);

  return (
    <div className={styles.roleActions}>
      {canEdit ? (
        <Button onClick={() => setOpenDialog('edit')} variant="outline">
          {t('edit.action')}
        </Button>
      ) : null}
      <Button onClick={() => setOpenDialog('history')} variant="outline">
        {t('history.action')}
      </Button>
      {openDialog === 'edit' ? (
        <EditRoleDialog
          onClose={close}
          summary={summary}
          onSaved={(name) => {
            close();
            onSaved(name);
          }}
        />
      ) : null}
      {openDialog === 'history' ? <RoleHistoryDialog onClose={close} summary={summary} /> : null}
    </div>
  );
};
