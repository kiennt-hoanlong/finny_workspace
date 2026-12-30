import { useState } from 'react';

import { EJournalEntryInputMode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useFocusAfterSend, useIsMounted, useUnsavedChanges } from '@/lib';
import { Callout, readIsoDate } from '@mindra-ui';

import { entryFormSchema } from '../../form-schemas';
import { useAttachmentUploads } from '../pickers';
import { AttachmentsCard } from './attachments-card';
import { fillInDueDates } from './due-date';
import styles from './entry-form.module.css';
import { toJournalEntryInput } from './entry-input';
import { EntryLinesCard } from './entry-lines-card';
import { haveFilesChanged } from './files-changed';
import { GeneralInfoCard } from './general-info-card';
import { LinePartnerDialogs } from './line-partner-dialogs';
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
import { useLinePartners } from './use-line-partners';
import { usePartnerAccounts } from './use-partner-accounts';

import type { IAccountingLookups, IJournalEntryInput } from '@finny/shared';
import type { ReactNode, SyntheticEvent } from 'react';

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
  /** The intent of the save under way: the button pressed says that it waits. */
  savingAs: TIntent | null;
}

interface IJournalEntryFormProps<TIntent extends string> {
  lookups: IAccountingLookups;
  /** What the form opens with: `toEntryFormValues`, `toSavedEntryFormValues`, or a new entry. */
  defaultValues: TEntryFormValues;
  /** The files the entry already has: `toAttachmentFiles(entry)`. */
  initialFiles?: IAttachmentFile[];
  /** The draft being edited (UF-1): it is checked as that one while it is typed. */
  draftId?: string;
  /** The posted entry being amended (UF-2): the "Ghi sổ" rate leaves its own lines out. */
  amendedEntryId?: string;
  /**
   * The entry is edited in the MISA version (UC 4.18): its number is typed, its period may be
   * locked, and what the posting would suggest or do to the cash flow is not told.
   */
  isMisaVersion?: boolean;
  /**
   * The entry turns another one around (UC 4.5): its document has the date it is posted on, and it
   * keeps one file at least, the ground it was made on (1i).
   */
  isReversal?: boolean;
  /** Boxes kept as the entry has them. */
  lockedFields?: readonly TEntryLockedField[];
  /** Above the cards: what the user may not do here, say. */
  notice?: ReactNode;
  /** At the end of "Thông tin chung": "Lý do *" of UF-2. */
  generalInfoExtra?: ReactNode;
  /** Checks what `generalInfoExtra` holds and marks it, as each save checks the other boxes. */
  checkExtra?: () => Promise<boolean>;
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
  draftId,
  amendedEntryId,
  isMisaVersion = false,
  isReversal = false,
  lockedFields = [],
  notice,
  generalInfoExtra,
  checkExtra,
  submitIntent,
  onSave,
  isSaving,
  saveError,
  renderActions,
}: IJournalEntryFormProps<TIntent>) => {
  const { t } = useTranslation('journal');
  const isMounted = useIsMounted();
  const form = useForm<TEntryFormValues>({ resolver: zodResolver(entryFormSchema), defaultValues });
  const { errors, isDirty, isSubmitted, isSubmitting } = form.formState;
  const [pressed, setPressed] = useState(submitIntent);
  // While it submits, a save waits for what is being filled in.
  const isSending = isSubmitting || isSaving;
  useFocusAfterSend(isSending);
  const dueDates = useDueDates(form);
  const lines = useEntryLines(form, dueDates.lines);
  const pairs = useEntryPairs(form, dueDates.pairs);
  const values = { ...useEntryValues(form.control), lines: lines.values, pairs: pairs.values };
  const { cashSources } = lookups;
  const foreign = useForeignLines(form, lines, { cashSources, amendedEntryId });
  const partners = useLinePartners(usePartnerAccounts(form, { foreign, pairs }));
  const numbering = useDocumentNumber(form, {
    isLocked: lockedFields.includes('documentNumber'),
    isAlwaysTyped: isMisaVersion,
  });
  const uploads = useAttachmentUploads({ initialFiles });
  const lacksBasis = isReversal && uploads.files.length === 0;
  const isBasisMissing = isSubmitted && lacksBasis && !uploads.isUploading;
  const extras = { expectedDocumentNumber: numbering.expected, files: uploads.files };
  const preview = useEntryPreview(values, extras, draftId);
  const report = useEntryFormReport({
    errors,
    error: saveError,
    values,
    documentNumber: numbering.shown,
    rowKeys: values.inputMode === EJournalEntryInputMode.Pair ? pairs.keys : lines.keys,
    dueDates,
    isAmendment: amendedEntryId !== undefined,
  });
  const release = useUnsavedChanges(
    isDirty || uploads.isUploading || haveFilesChanged(uploads.files, initialFiles),
  );

  const save = (intent: TIntent) => async (event?: SyntheticEvent) => {
    event?.preventDefault();
    setPressed(intent);
    const isExtraRight = checkExtra ? await checkExtra() : true;
    await form.handleSubmit(async () => {
      if (!isExtraRight || lacksBasis) return;
      await foreign.settle();
      const dueDateFacts = await dueDates.settle();
      // The form can be left while the save waits; what was filled in meanwhile is checked too.
      if (dueDateFacts === null || !isMounted() || !(await form.trigger())) return;
      const typed = form.getValues();
      // Only the rows of the way chosen are sent, so only those are moved up.
      const rows =
        typed.inputMode === EJournalEntryInputMode.Pair
          ? { pairs: pairs.compact() }
          : { lines: lines.compact() };
      const filled = fillInDueDates({ ...typed, ...rows }, dueDateFacts);
      onSave(toJournalEntryInput(filled, extras), intent, release);
    })();
  };

  const followPostingDate = (): void => {
    const day = readIsoDate(form.getValues('postingDate'));
    if (isReversal && day) form.setValue('documentDate', day, { shouldDirty: true });
    foreign.followPostingDate();
  };

  return (
    <>
      <form noValidate className={styles.form} onSubmit={save(submitIntent)}>
        {/* What is typed over a save would be lost with it: the boxes wait too. */}
        <div className={styles.cards} inert={isSending}>
          {notice}
          <StoppedRefsNotice values={values} />
          <GeneralInfoCard
            extra={generalInfoExtra}
            fieldTexts={report.fieldTexts}
            form={form}
            hasPeriodHint={!isMisaVersion}
            lockedFields={isReversal ? [...lockedFields, 'documentDate'] : lockedFields}
            lookups={lookups}
            numbering={numbering}
            onCurrencyChange={foreign.followCurrency}
            onPostingDateChange={followPostingDate}
          />
          {report.notice ? (
            <Callout ref={showOnScreen} title={t('entryForm.saveFailed.title')} tone="destructive">
              {report.notice}
            </Callout>
          ) : null}
          {isMisaVersion ? null : (
            <PostingSuggestionsCard
              form={form}
              lines={lines}
              pairs={pairs}
              partners={partners}
              values={values}
            />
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
            partners={partners}
            preview={isMisaVersion || isReversal ? { ...preview, cashFlowNotes: null } : preview}
            report={report}
          />
          <AttachmentsCard
            isBasisMissing={isBasisMissing}
            isReversal={isReversal}
            uploads={uploads}
          />
        </div>
        <div className={styles.actions}>
          {renderActions({
            save,
            isBusy: isSending || uploads.isUploading,
            savingAs: isSending ? pressed : null,
          })}
        </div>
      </form>
      <LinePartnerDialogs partners={partners} />
    </>
  );
};
