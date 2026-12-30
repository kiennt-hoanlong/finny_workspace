import { EJournalEntryAction, EJournalEntryCopyKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { copyJournalEntryPath } from '@/features/journal';
import { Button, buttonVariants } from '@mindra-ui';

import { useTraceBack } from '../use-trace-back';
import { EntryPrintButton } from './entry-print';
import { slotKey } from './slot-key';

import type { ComponentType } from 'react';

import type { IEntrySlotProps } from './entry-detail-slots';

interface IEntryDetailActionsProps extends IEntrySlotProps {
  /** What the other flows plug in after "Nhân bản". */
  actions?: readonly ComponentType<IEntrySlotProps>[];
}

/**
 * The buttons of the title row (plan §4.4; Figma 3424:606248): "In phiếu kế toán" and "Nhân bản" when
 * the server allows them, then the buttons of the other flows, then "Quay lại" on a page a trace
 * opened.
 */
export const EntryDetailActions = ({ entry, actions = [] }: IEntryDetailActionsProps) => {
  const { t } = useTranslation('journalBook');
  const goBack = useTraceBack();

  return (
    <>
      {entry.allowedActions.includes(EJournalEntryAction.Print) ? (
        <EntryPrintButton entryId={entry.id} />
      ) : null}
      {entry.allowedActions.includes(EJournalEntryAction.Duplicate) ? (
        <Link
          className={buttonVariants({ variant: 'outline' })}
          to={copyJournalEntryPath(entry.id, EJournalEntryCopyKind.Duplicate)}
        >
          {t('entry.duplicate')}
        </Link>
      ) : null}
      {actions.map((Action) => (
        <Action key={slotKey(Action)} entry={entry} />
      ))}
      {goBack ? (
        <Button onClick={goBack} variant="outline">
          {t('entry.back')}
        </Button>
      ) : null}
    </>
  );
};
