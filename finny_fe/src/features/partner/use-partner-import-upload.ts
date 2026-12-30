import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { partnerImportUploadSchema } from './schemas';

import type { TPartnerImportUploadInput, TPartnerImportUploadValues } from './schemas';
import type { IPartnerImportCreation } from './use-partner-import-creation';

/**
 * The upload card of design 4.6: the file chosen. "Tải lên" hands it to `creation`, held above
 * the tabs, which reads and sends it; a file that is not the template, is over the limits or holds
 * a cell Excel changed stays in the card with the reason (UC 4.6, 2a and 2b). Choosing another
 * file drops the reason the last one was refused, the API's included.
 */
export const usePartnerImportUpload = (creation: IPartnerImportCreation) => {
  const { t } = useTranslation('partner');
  const form = useForm<TPartnerImportUploadValues, unknown, TPartnerImportUploadInput>({
    resolver: zodResolver(partnerImportUploadSchema),
    defaultValues: { file: null },
  });

  const choose = (file: File | null) => {
    form.clearErrors('file');
    creation.clearProblem();
    form.setValue('file', file);
  };

  /** "Tải lại" of a file that got no answer: never sent again on its own (UC 4.6 step 2). */
  const startOver = () => {
    choose(null);
    creation.readImportsAgain();
  };

  const submit = form.handleSubmit(({ file }) =>
    creation.upload(file, {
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

  return { form, choose, startOver, submit, problemText, isInvalid };
};
