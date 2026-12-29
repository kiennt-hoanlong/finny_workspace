import { EJournalEntryInputMode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useIsMounted, useUnsavedChanges } from '@/lib';
import { Callout } from '@mindra-ui';

import { entryFormSchema } from '../../form-schemas';
import { AttachmentPicker, useAttachmentUploads } from '../pickers';
import { fillInDueDates } from './due-date';
import { EntryCard } from './entry-card';
import styles from './entry-form.module.css';
import { toJournalEntryInput } from './entry-input';
import { EntryLinesCard } from './entry-lines-card';
import { haveFilesChanged } from './files-changed';
import { GeneralInfoCard } from './general-info-card';
import { PostingSuggestionsCard } from './posting-suggestions-card';
import { showOnScreen } from './show-on-screen';
import { StoppedRefsNotice } from './stopped-refs-notice';
import { useDocumentNumber } from './use-document-number';
import { useDueDates } from './use-due-dates';
import { useEntryFormReport } from './use-entry-form-report';
import { useEntryLines } from './use-entry-lines';
import { useEntryPairs } from './use-entry-pairs';
import { useEntryPreview } from './use-entry-preview';
import { useEntryValues } from './use-entry-values';
import { useForeignLines } from './use-foreign-lines';

import type { IAccountingLookups, IJournalEntryInput } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TEntryFormValues } from '../../form-schemas';
import type { IAttachmentFile } from '../pickers';
import type { TEntryLockedField } from './general-info-card';

export type { TEntryFormValues } from '../../form-schemas';
export type { TEntryLockedField } from './general-info-card';

/** What the buttons of the place using the form act with. */
export interface IEntryFormActionsApi<TIntent extends string> {
  /** Checks the form, then hands the entry it makes to `onSave` with this intent. */
  save: (intent: TIntent) => () => void;
  /** A save or an upload is under way: the buttons wait. */
  isBusy: boolean;
}

interface IJournalEntryFormProps<TIntent extends string> {
  lookups: IAccountingLookups;
  /** What the form opens with: `toEntryFormValues`, `toSavedEntryFormValues`, or a new entry. */
  defaultValues: TEntryFormValues;
  /** The files the entry already has: `toAttachmentFiles(entry)`. */
  initialFiles?: IAttachmentFile[];
  /** The posted entry being amended (UF-2): the "Ghi sổ" rate leaves its own lines out. */
  amendedEntryId?: string;
  /**
   * The entry is edited in the MISA version (UC 4.18): its number is typed, its period may be
   * locked, and what the posting would suggest or do to the cash flow is not told.
   */
  isMisaVersion?: boolean;
  /** Boxes kept as the entry has them. */
  lockedFields?: readonly TEntryLockedField[];
  /** Above the cards: what the user may not do here, say. */
  notice?: ReactNode;
  /** At the end of "Thông tin chung": "Lý do sửa *" of UF-2. */
  generalInfoExtra?: ReactNode;
  /** What pressing Enter in a box does. */
  submitIntent: TIntent;
  /**
   * Sends the entry. The form does not call the API: the place using it does, and hands back what
   * it is doing in `isSaving` and why it was refused in `saveError`. `release`: to call once the
   * entry is saved and before another page opens, or the form would ask about what was typed.
   */
  onSave: (input: IJournalEntryInput, intent: TIntent, release: () => void) => void;
  isSaving: boolean;
  /** Why the last save was refused: its boxes and lines are marked, the red frame says it all. */
  saveError: unknown;
  /** The row of buttons at the bottom. */
  renderActions: (api: IEntryFormActionsApi<TIntent>) => ReactNode;
}

/**
 * The form of a journal entry of design 4.2 (Figma 736:290155): "Thông tin chung", the posting
 * suggestions, "Các dòng Nợ Có", "Tệp đính kèm", then the buttons the place using it gives. A
 * refused save marks what is wrong and says it all at once. Used by "Thêm bút toán", "Sửa bút toán
 * nháp" (UF-1), "Sửa bút toán" (UF-2) and the edit of an entry in the MISA version (UC 4.18).
 */
export const JournalEntryForm = <TIntent extends string>({
  lookups,
  defaultValues,
  initialFiles,
  amendedEntryId,
  isMisaVersion = false,
  lockedFields = [],
  notice,
  generalInfoExtra,
  submitIntent,
  onSave,
  isSaving,
  saveError,
  renderActions,
}: IJournalEntryFormProps<TIntent>) => {
  const { t } = useTranslation('journal');
  const isMounted = useIsMounted();
  const form = useForm<TEntryFormValues>({
    resolver: zodResolver(entryFormSchema),
    defaultValues,
  });
  // While it submits, a save waits for what is being filled in: it is not to be pressed again.
  const { errors, isDirty, isSubmitting } = form.formState;
  const dueDates = useDueDates(form);
  const lines = useEntryLines(form, dueDates.lines);
  const pairs = useEntryPairs(form, dueDates.pairs);
  const values = { ...useEntryValues(form.control), lines: lines.values, pairs: pairs.values };
  const { cashSources } = lookups;
  const foreign = useForeignLines(form, lines, { cashSources, amendedEntryId });
  const numbering = useDocumentNumber(form, {
    isLocked: lockedFields.includes('documentNumber'),
    isAlwaysTyped: isMisaVersion,
  });
  const uploads = useAttachmentUploads({ initialFiles });
  const extras = { expectedDocumentNumber: numbering.expected, files: uploads.files };
  const preview = useEntryPreview(values, extras);
  const report = useEntryFormReport({
    errors,
    error: saveError,
    values,
    documentNumber: numbering.shown,
    isAmendment: amendedEntryId !== undefined,
  });
  const release = useUnsavedChanges(isDirty || haveFilesChanged(uploads.files, initialFiles));

  const save = (intent: TIntent) =>
    form.handleSubmit(async () => {
      await foreign.settle();
      const terms = await dueDates.settle();
      // While the save waits the form can still be typed in, or left without saving.
      if (!isMounted() || !(await form.trigger())) return;
      const typed = form.getValues();
      // Only the rows of the way chosen are sent, so only those are moved up.
      const rows =
        typed.inputMode === EJournalEntryInputMode.Pair
          ? { pairs: pairs.compact() }
          : { lines: lines.compact() };
      const filled = fillInDueDates({ ...typed, ...rows }, terms);
      onSave(toJournalEntryInput(filled, extras), intent, release);
    });

  return (
    <form noValidate className={styles.form} onSubmit={save(submitIntent)}>
      {notice}
      <StoppedRefsNotice values={values} />
      <GeneralInfoCard
        extra={generalInfoExtra}
        fieldTexts={report.fieldTexts}
        form={form}
        hasPeriodHint={!isMisaVersion}
        lockedFields={lockedFields}
        lookups={lookups}
        numbering={numbering}
        onCurrencyChange={foreign.followCurrency}
        onPostingDateChange={foreign.followPostingDate}
      />
      {report.notice ? (
        <Callout ref={showOnScreen} title={t('entryForm.saveFailed.title')} tone="destructive">
          {report.notice}
        </Callout>
      ) : null}
      {isMisaVersion ? null : (
        <PostingSuggestionsCard form={form} lines={lines} pairs={pairs} values={values} />
      )}
      <EntryLinesCard
        currencyCode={values.currencyCode}
        dueDates={dueDates}
        foreign={foreign}
        lines={lines}
        lookups={lookups}
        mode={values.inputMode}
        onModeChange={(mode) => form.setValue('inputMode', mode, { shouldDirty: true })}
        pairs={pairs}
        preview={isMisaVersion ? { ...preview, cashFlowNotes: null } : preview}
        report={report}
      />
      <EntryCard title={t('entryForm.attachments.title')}>
        <AttachmentPicker
          buttonSide="end"
          className={styles.attachments}
          hint={t('entryForm.attachments.hint')}
          uploads={uploads}
        />
      </EntryCard>
      <div className={styles.actions}>
        {renderActions({ save, isBusy: isSubmitting || isSaving || uploads.isUploading })}
      </div>
    </form>
  );
};
