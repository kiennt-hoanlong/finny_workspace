import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { ENTRY_IMPORTS_PATH } from '@/features/journal';
import { Button } from '@mindra-ui';

import { useEntryImportRights } from '../use-entry-import-rights';
import styles from './entry-import-actions.module.css';
import { PostEntryImportDialog } from './post-entry-import-dialog';

import type { IEntryImport } from '@finny/shared';

import type { IEntryPostOutcome } from '../types';
import type { TEntryImportAction } from '../use-entry-import-rights';

interface IEntryImportActionsProps {
  entryImport: IEntryImport;
  /** "Ghi sổ lần nhập" left drafts behind: what the page is to tell. */
  onHeld: (outcome: IEntryPostOutcome) => void;
}

/**
 * The buttons at the end of the title row of an import (design 4.17 bước 4), the main "Ghi sổ lần
 * nhập" as long as drafts are left. Once the import is posted whole the list is shown again, as the
 * design does.
 */
export const EntryImportActions = ({ entryImport, onHeld }: IEntryImportActionsProps) => {
  const { t } = useTranslation('entryImport');
  const navigate = useNavigate();
  const actions = useEntryImportRights(entryImport);
  const [open, setOpen] = useState<TEntryImportAction | null>(null);
  // A dialog stays open over an import somebody else has just acted on: it says so.
  if (actions.length === 0 && open === null) return null;

  const close = (): void => setOpen(null);
  const backToList = (): void => {
    void navigate(ENTRY_IMPORTS_PATH);
  };
  const handleHeld = (outcome: IEntryPostOutcome): void => {
    close();
    onHeld(outcome);
  };

  return (
    <div className={styles.actions}>
      {actions.map((action) => (
        <Button key={action} onClick={() => setOpen(action)}>
          {t(`action.${action}.open`)}
        </Button>
      ))}
      {open === 'post' ? (
        <PostEntryImportDialog
          entryImport={entryImport}
          onClose={close}
          onHeld={handleHeld}
          onPosted={backToList}
        />
      ) : null}
    </div>
  );
};
