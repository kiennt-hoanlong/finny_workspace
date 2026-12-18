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

  const isAllowed = entry.allowedActions.includes(EJournalEntryAction.Attach);

  // The entry read again after attaching may no longer allow it: the open dialog stays until it
  // closes, so that what it says once done is still said.
  if (!isAllowed && !isOpen) return null;
  return (
    <>
      {isAllowed ? (
        <Button
          onClick={() => {
            setOpen(true);
          }}
        >
          {t('attach.open')}
        </Button>
      ) : null}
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
