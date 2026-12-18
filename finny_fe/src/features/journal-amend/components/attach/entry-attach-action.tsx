import { useState } from 'react';

import { EJournalEntryAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import { AttachFilesDialog } from './attach-files-dialog';

import type { IJournalEntryDetail } from '@finny/shared';

/**
 * "Đính kèm tệp" in "Tệp đính kèm" of a posted entry (Figma 4.9 bước 5), for who may amend it. The
 * server says when it may (`ATTACH`): a locked period takes the button away.
 */
export const EntryAttachAction = ({ entry }: { entry: IJournalEntryDetail }) => {
  const { t } = useTranslation('journalAmend');
  const [isOpen, setOpen] = useState(false);

  if (!entry.allowedActions.includes(EJournalEntryAction.Attach)) return null;
  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        {t('attach.open')}
      </Button>
      {isOpen ? (
        <AttachFilesDialog
          entry={entry}
          onClose={() => {
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
};
