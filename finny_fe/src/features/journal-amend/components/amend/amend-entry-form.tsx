import { useId, useState } from 'react';

import { EJournalEntryAction, JOURNAL_AMEND_REASON_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router';

import {
  EntryFormHeader,
  JournalEntryForm,
  journalEntryPath,
  toAttachmentFiles,
  toSavedEntryFormValues,
} from '@/features/journal';
import { useHasUnsavedChanges } from '@/lib';
import { Button, buttonVariants, Callout, Field, FieldError, FieldLabel, Input } from '@mindra-ui';

import { CorrectionBlockedDialog } from '../correction-blocked-dialog';
import { showOnScreen } from '../show-on-screen';
import styles from './amend.module.css';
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
 * was typed the form stays, and "Lưu" is what says it: the box then closes on the form.
 *
 * `entry` is read again while the form is open. The form stays with the entry it was filled from:
 * after a change by someone else, "Lưu" is refused and the user reloads (UC 4.5, 4b).
 */
export const AmendEntryForm = ({ entry, check, lookups }: IAmendEntryFormProps) => {
  const { t } = useTranslation('journalAmend');
  const navigate = useNavigate();
  const reasonId = useId();
  const hasTyped = useHasUnsavedChanges();
  const [filledFrom] = useState(entry);
  const amend = useAmendEntryForm(filledFrom);
  const entryNumber = entry.entryNumber ?? '';
  const backTo = journalEntryPath(entry.id);
  const reasonErrorId = amend.reasonText ? `${reasonId}-error` : undefined;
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
  }

  return (
    <>
      <EntryFormHeader title={t('amend.title', { entryNumber })} />
      <JournalEntryForm<'amend'>
        amendedEntryId={entry.id}
        checkExtra={amend.checkReason}
        defaultValues={toSavedEntryFormValues(filledFrom)}
        initialFiles={toAttachmentFiles(filledFrom)}
        isSaving={amend.isPending}
        lockedFields={LOCKED_FIELDS}
        lookups={lookups}
        onSave={(input, _intent, release) => amend.save(input, release)}
        saveError={amend.saveError}
        submitIntent="amend"
        generalInfoExtra={
          <Field className={styles.reason}>
            <FieldLabel className={styles.required} htmlFor={reasonId}>
              {t('amend.reason')}
            </FieldLabel>
            <Input
              aria-required
              aria-describedby={reasonErrorId}
              aria-invalid={amend.reasonText ? true : undefined}
              autoComplete="off"
              id={reasonId}
              maxLength={JOURNAL_AMEND_REASON_MAX_LENGTH}
              {...amend.reasonInput}
            />
            <FieldError id={reasonErrorId}>{amend.reasonText}</FieldError>
          </Field>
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
