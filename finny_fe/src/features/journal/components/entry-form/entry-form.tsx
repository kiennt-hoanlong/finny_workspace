import { EAuditModule, EPermissionAction } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { usePermission } from '@/features/access';
import { useUnsavedChanges } from '@/lib';
import { Button, buttonVariants, Callout, cn } from '@mindra-ui';

import { ACCOUNTING_PATH } from '../../config';
import { entryFormSchema } from '../../form-schemas';
import { AttachmentPicker, useAttachmentUploads } from '../pickers';
import { EntryCard } from './entry-card';
import styles from './entry-form.module.css';
import { EntryLinesCard } from './entry-lines-card';
import { GeneralInfoCard } from './general-info-card';
import { PostingSuggestionsCard } from './posting-suggestions-card';
import { useDocumentNumber } from './use-document-number';
import { useEntryFormReport } from './use-entry-form-report';
import { useEntryLines } from './use-entry-lines';
import { useEntryPairs } from './use-entry-pairs';
import { useEntryPreview } from './use-entry-preview';
import { useEntrySave } from './use-entry-save';
import { useEntryValues } from './use-entry-values';
import { useForeignLines } from './use-foreign-lines';

import type { IAccountingLookups, ICreateJournalEntryInput } from '@finny/shared';

import type { TEntryFormValues } from '../../form-schemas';
import type { IAttachmentFile } from '../pickers';
import type { IEntryDraftRef } from './use-entry-save';

interface IEntryFormProps {
  lookups: IAccountingLookups;
  /** What the form opens with: a new entry, or one filled from another. */
  defaultValues: TEntryFormValues;
  /** Sent with the save of a form filled from another entry. */
  copyOf?: Pick<ICreateJournalEntryInput, 'copiedFromEntryId' | 'copyKind'>;
  /** The draft the form changes; none for a new entry. */
  draft?: IEntryDraftRef;
  /** The files the draft already has. */
  initialFiles?: IAttachmentFile[];
  /** Where "Hủy" leads: the page of the draft, or "Kế toán" for a new entry. */
  cancelTo?: string;
}

/** Brings into view a notice that appears away from the button that caused it. */
const showOnScreen = (node: HTMLElement | null): void => {
  node?.scrollIntoView?.({ block: 'nearest' });
};

/**
 * "Thêm bút toán" of design 4.2 (Figma 736:290155): the general information, the lines, the files,
 * then "Lưu nháp" and, for who may post, "Lưu và ghi sổ". A refused save marks what is wrong and
 * says it all at once.
 */
export const EntryForm = ({
  lookups,
  defaultValues,
  copyOf,
  draft,
  initialFiles,
  cancelTo = ACCOUNTING_PATH,
}: IEntryFormProps) => {
  const { t } = useTranslation('journal');
  const form = useForm<TEntryFormValues>({
    resolver: zodResolver(entryFormSchema),
    defaultValues,
  });
  const values = useEntryValues(form.control);
  const lines = useEntryLines(form);
  const pairs = useEntryPairs(form);
  const foreign = useForeignLines(form, lines);
  const numbering = useDocumentNumber(form);
  const uploads = useAttachmentUploads({ initialFiles });
  const extras = { expectedDocumentNumber: numbering.expected, files: uploads.files };
  const saving = useEntrySave({ form, lines, pairs, copyOf, draft, ...extras });
  const preview = useEntryPreview(values, extras);
  const report = useEntryFormReport({
    errors: form.formState.errors,
    error: saving.error,
    values,
    documentNumber: numbering.shown,
  });
  const canPost = usePermission(EAuditModule.Fin13, EPermissionAction.Post);
  const isBusy = saving.isSaving || uploads.isUploading;
  const fileIds = (files: IAttachmentFile[] = []): string =>
    files.map(({ storedFileId }) => storedFileId).join();
  useUnsavedChanges(form.formState.isDirty || fileIds(uploads.files) !== fileIds(initialFiles));

  return (
    <form noValidate className={styles.form} onSubmit={saving.saveDraft}>
      {canPost ? null : (
        <Callout title={t('entryForm.createOnly.title')} tone="info">
          {t('entryForm.createOnly.body')}
        </Callout>
      )}
      <GeneralInfoCard
        fieldTexts={report.fieldTexts}
        form={form}
        lookups={lookups}
        numbering={numbering}
        onEntryRateChange={foreign.followEntry}
      />
      {report.notice ? (
        <Callout ref={showOnScreen} title={t('entryForm.saveFailed.title')} tone="destructive">
          {report.notice}
        </Callout>
      ) : null}
      <PostingSuggestionsCard form={form} lines={lines} pairs={pairs} values={values} />
      <EntryLinesCard
        currencyCode={values.currencyCode}
        foreign={foreign}
        lines={lines}
        lookups={lookups}
        mode={values.inputMode}
        onModeChange={(mode) => form.setValue('inputMode', mode, { shouldDirty: true })}
        pairs={pairs}
        preview={preview}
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
        <Link className={buttonVariants({ variant: 'outline' })} to={cancelTo}>
          {t('entryForm.actions.cancel')}
        </Link>
        {canPost ? (
          <Button disabled={isBusy} onClick={saving.saveAndPost} variant="outline">
            {t('entryForm.actions.saveAndPost')}
          </Button>
        ) : null}
        <Button className={cn(isBusy && styles.busy)} disabled={isBusy} type="submit">
          {t('entryForm.actions.saveDraft')}
        </Button>
      </div>
    </form>
  );
};
