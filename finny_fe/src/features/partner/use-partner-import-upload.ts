import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useUnsavedChanges } from '@/lib';

import { partnerImportUploadSchema } from './schemas';

import type { TPartnerImportUploadInput, TPartnerImportUploadValues } from './schemas';
import type { IPartnerImportCreation } from './use-partner-import-creation';

/**
 * The upload card of design 4.6: the file chosen, held above the tabs so that it stays while the
 * other one is read. Leaving the page with it asks (FIN-01 mục 6 dòng 19 g). "Tải lên" hands it to
 * `creation`, which reads and sends it; a file that is not the template, is over the limits or holds
 * a cell Excel changed stays in the card with the reason (UC 4.6, 2a and 2b). Choosing another
 * file drops the reason the last one was refused, the API's included.
 */
export const usePartnerImportUpload = (creation: IPartnerImportCreation) => {
  const { t } = useTranslation('partner');
  const form = useForm<TPartnerImportUploadValues, unknown, TPartnerImportUploadInput>({
    resolver: zodResolver(partnerImportUploadSchema),
    defaultValues: { file: null },
  });

  const file = useWatch({ control: form.control, name: 'file' });
  // Not `isDirty`: a file set by code is no change to react-hook-form.
  useUnsavedChanges(file !== null);

  const choose = (next: File | null) => {
    form.clearErrors('file');
    creation.clearProblem();
    form.setValue('file', next);
  };

  const submit = form.handleSubmit(({ file: chosen }) =>
    creation.upload(chosen, {
      onSuccess: () => {
        form.reset();
      },
      // The browser will not read it again: the user chooses it anew.
      onFileLost: () => {
        form.setValue('file', null);
      },
    }),
  );

  const missing = form.formState.errors.file?.message;
  const problemText = missing ? t(missing) : creation.problemText;
  // A refusal for another reason, such as a lost connection, says nothing against the file.
  const isInvalid = Boolean(missing) || creation.isFileProblem;

  const isBusy = form.formState.isSubmitting || creation.isBusy;

  return { file, choose, submit, problemText, isInvalid, isBusy };
};

export type TPartnerImportUpload = ReturnType<typeof usePartnerImportUpload>;
