import { EJournalAttachmentPurpose } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import { useUnsavedChanges } from '@/lib';

import { reversalDraftFormSchema } from '../../form-schemas';
import { useNextDocumentNumberQuery } from '../../hooks';
import { useAttachmentUploads } from '../pickers';
import { toJournalEntryInput } from './entry-input';
import { toAttachmentFiles, toSavedEntryFormValues } from './entry-source';
import { haveFilesChanged } from './files-changed';
import { useEntryFormReport } from './use-entry-form-report';

import type { IJournalEntryDetail } from '@finny/shared';

import type { TReversalDraftFormValues } from '../../form-schemas';
import type { TEntrySaveIntent, TEntrySaving } from './use-entry-save';

/**
 * A draft reversal (G3: it could not be posted when it was made). The server takes its posting date,
 * its basis and its files, and keeps the rest as saved; the document date goes with the posting date.
 * The rest is sent as it was read, since the route takes the whole entry.
 */
export const useReversalDraftForm = (entry: IJournalEntryDetail, saving: TEntrySaving) => {
  const initialFiles = toAttachmentFiles(entry);
  const uploads = useAttachmentUploads({ initialFiles });
  const form = useForm<TReversalDraftFormValues>({
    resolver: zodResolver(reversalDraftFormSchema),
    defaultValues: { postingDate: entry.postingDate, reversalBasis: entry.reversalBasis ?? '' },
  });
  const { errors, isDirty, isSubmitted } = form.formState;
  const postingDate = useWatch({ control: form.control, name: 'postingDate' });
  const values = { ...toSavedEntryFormValues(entry), postingDate, documentDate: postingDate };

  const { documentTypeId } = values;
  const nextNumber = useNextDocumentNumberQuery(
    entry.documentNumber === null && documentTypeId && postingDate
      ? { documentTypeId, documentDate: postingDate }
      : null,
  );
  const expectedNumber = entry.documentNumber === null ? (nextNumber.data?.number ?? null) : null;
  const documentNumber = entry.documentNumber ?? expectedNumber ?? '';
  const report = useEntryFormReport({
    errors: { postingDate: errors.postingDate },
    error: saving.error,
    values,
    documentNumber,
  });
  const hasFiles = uploads.files.length > 0;
  useUnsavedChanges(isDirty || haveFilesChanged(uploads.files, initialFiles));

  const save = (intent: TEntrySaveIntent) =>
    form.handleSubmit((typed) => {
      if (!hasFiles) return;
      const input = toJournalEntryInput(
        { ...values, postingDate: typed.postingDate, documentDate: typed.postingDate },
        { expectedDocumentNumber: expectedNumber, files: uploads.files },
      );
      const attachments = input.attachments.map((file) => ({
        ...file,
        purpose: EJournalAttachmentPurpose.ReversalBasis,
      }));
      saving.save({ ...input, attachments, reversalBasis: typed.reversalBasis }, intent);
    });

  return {
    form,
    uploads,
    postingDate,
    documentNumber,
    report,
    /** QT-21 j: a reversal is made on the ground of one file at least. */
    lacksFiles: isSubmitted && !hasFiles,
    save,
    isBusy: saving.isSaving || uploads.isUploading,
  };
};

export type TReversalDraftApi = ReturnType<typeof useReversalDraftForm>;
