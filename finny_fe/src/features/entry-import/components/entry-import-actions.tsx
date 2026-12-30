import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { ENTRY_IMPORTS_PATH } from '@/features/journal';
import { Button } from '@mindra-ui';

import { useEntryImportRights } from '../use-entry-import-rights';
import { CancelEntryImportDialog } from './cancel-entry-import-dialog';
import { DeleteEntryImportDialog } from './delete-entry-import-dialog';
import styles from './entry-import-actions.module.css';
import { PostEntryImportDialog } from './post-entry-import-dialog';

import type { IEntryImportDetail } from '@finny/shared';

import type { IEntryPostOutcome } from '../types';
import type { TEntryImportAction } from '../use-entry-import-rights';

interface IEntryImportActionsProps {
  detail: IEntryImportDetail;
  /** "Ghi sổ lần nhập" left drafts behind: what the page is to tell. */
  onHeld: (outcome: IEntryPostOutcome) => void;
}

/**
 * The buttons at the end of the title row of an import (design 4.17 bước 4): "Xóa lần nhập" or "Hủy
 * lần nhập", then the main "Ghi sổ lần nhập" as long as drafts are left. Once the import is posted
 * whole, cancelled or deleted, the list is shown again, as the design does (d10 m).
 */
export const EntryImportActions = ({ detail, onHeld }: IEntryImportActionsProps) => {
  const { t } = useTranslation('entryImport');
  const navigate = useNavigate();
  const actions = useEntryImportRights(detail);
  const [open, setOpen] = useState<TEntryImportAction | null>(null);
  // A dialog stays open over an import somebody else has just acted on: it says so.
  if (actions.length === 0 && open === null) return null;

  const close = (): void => setOpen(null);
  const backToList = (): void => {
    // The page of an import deleted is not one to come back to.
    void navigate(ENTRY_IMPORTS_PATH, { replace: open === 'delete' });
  };
  const handleHeld = (outcome: IEntryPostOutcome): void => {
    close();
    onHeld(outcome);
  };

  return (
    <div className={styles.actions}>
      {actions.map((action) => (
        <Button
          key={action}
          onClick={() => setOpen(action)}
          variant={action === 'post' ? 'default' : 'outline'}
        >
          {t(`action.${action}.open`)}
        </Button>
      ))}
      {open === 'post' ? (
        <PostEntryImportDialog
          entryImport={detail}
          onClose={close}
          onHeld={handleHeld}
          onPosted={backToList}
        />
      ) : null}
      {open === 'cancel' ? (
        <CancelEntryImportDialog detail={detail} onCancelled={backToList} onClose={close} />
      ) : null}
      {open === 'delete' ? (
        <DeleteEntryImportDialog detail={detail} onClose={close} onDeleted={backToList} />
      ) : null}
    </div>
  );
};
