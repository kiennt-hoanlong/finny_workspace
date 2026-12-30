import { useState } from 'react';

import {
  EJournalEntryAction,
  EJournalEntryKind,
  JOURNAL_AMEND_REASON_MAX_LENGTH,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';

import {
  EntryFormHeader,
  JournalEntryForm,
  journalEntryPath,
  showOnScreen,
  toAttachmentFiles,
  toSavedEntryFormValues,
} from '@/features/journal';
import { useHasUnsavedChanges } from '@/lib';
import { Button, buttonVariants, Callout } from '@mindra-ui';

import { CorrectionBlockedDialog } from '../correction-blocked-dialog';
import { ReasonField } from '../reason-field';
import { AmendReversalDialog } from './amend-reversal-dialog';
import styles from './amend.module.css';
import { isReversalReminded } from './reversal-reminder';
import { useAmendEntryForm } from './use-amend-entry-form';

import type { IAccountingLookups, IJournalAmendCheck, IJournalEntryDetail } from '@finny/shared';

interface IAmendEntryFormProps {
  /** The posted entry, as the page read it. */
  entry: IJournalEntryDetail;
  /** Route 3.1, read with the page. */
  check: IJournalAmendCheck;
  lookups: IAccountingLookups;
}

/** The two boxes "Sửa bút toán" keeps as the entry has them (QT-63 b, D5). */
const LOCKED_FIELDS = ['documentTypeId', 'documentNumber'] as const;

/**
 * "Sửa bút toán BT-…" (Figma 1475:208508): the form of the entry filled as it was posted, "Lý do *"
 * at the end of "Thông tin chung", "Hủy" and "Lưu". Opened for an entry that may not be amended (an
 * old link, a period locked meanwhile), it says why in the lock box, then goes back. Once something
 * was typed the form stays, and "Lưu" is what says it: the box then closes on the form. A reversal
 * opens on "Vẫn sửa" alone: opened by its address, the page asks that first (1d).
 *
 * `entry` is read again while the form is open. The form stays with the entry it was filled from, as
 * it was when the form opened: after a change by someone else, "Lưu" is refused and the user reloads
 * (UC 4.5, 4b).
 */
export const AmendEntryForm = ({ entry, check, lookups }: IAmendEntryFormProps) => {
  const { t } = useTranslation('journalAmend');
  const navigate = useNavigate();
  const { state } = useLocation();
  const hasTyped = useHasUnsavedChanges();
  const [filledFrom, setFilledFrom] = useState(entry);
  const isReversal = filledFrom.kind === EJournalEntryKind.Reversal;
  const [isReminded, setReminded] = useState(!isReversal || isReversalReminded(state));
  const amend = useAmendEntryForm(filledFrom);
  const entryNumber = entry.entryNumber ?? '';
  const backTo = journalEntryPath(entry.id);
  const leave = (): void => {
    void navigate(backTo, { replace: true });
  };

  if (!hasTyped && !amend.isSent) {
    if (!entry.allowedActions.includes(EJournalEntryAction.Amend))
      return <Navigate replace to={backTo} />;
    if (!check.amend.allowed) {
      return (
        <CorrectionBlockedDialog
          entryNumber={entryNumber}
          onClose={leave}
          refusal={{ correction: 'amend', blockers: check.amend.blockers, error: null }}
        />
      );
    }
    if (!isReminded) {
      const openForm = (): void => {
        setFilledFrom(entry);
        setReminded(true);
      };
      return <AmendReversalDialog entry={entry} onClose={leave} onConfirm={openForm} />;
    }
  }

  return (
    <>
      <EntryFormHeader title={t('amend.title', { entryNumber })} />
      <JournalEntryForm<'amend'>
        amendedEntryId={entry.id}
        checkExtra={amend.checkReason}
        defaultValues={toSavedEntryFormValues(filledFrom)}
        initialFiles={toAttachmentFiles(filledFrom)}
        isReversal={isReversal}
        isSaving={amend.isPending}
        lockedFields={LOCKED_FIELDS}
        lookups={lookups}
        onSave={(input, _intent, release) => amend.save(input, release)}
        saveError={amend.saveError}
        submitIntent="amend"
        generalInfoExtra={
          <ReasonField
            className={styles.reason}
            error={amend.reasonError}
            label={t('amend.reason')}
            maxLength={JOURNAL_AMEND_REASON_MAX_LENGTH}
            registration={amend.reasonInput}
          />
        }
        notice={
          amend.noticeText ? (
            <Callout ref={showOnScreen} title={t('amend.failed')} tone="destructive">
              {amend.noticeText}
            </Callout>
          ) : null
        }
        renderActions={({ isBusy, savingAs }) => (
          <>
            <Link className={buttonVariants({ variant: 'outline' })} to={backTo}>
              {t('amend.back')}
            </Link>
            <Button disabled={isBusy} type="submit">
              {t(savingAs ? 'amend.pending' : 'amend.submit')}
            </Button>
          </>
        )}
      />
      {amend.blockers ? (
        <CorrectionBlockedDialog
          entryNumber={entryNumber}
          onClose={amend.closeBlocked}
          refusal={{ correction: 'amend', blockers: amend.blockers, error: null }}
        />
      ) : null}
    </>
  );
};
