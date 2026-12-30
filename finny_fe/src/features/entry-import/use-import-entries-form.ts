import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey, isConnectionLost } from '@/lib';

import { importEntriesSchema } from './form-schemas';
import { useCheckEntryImportFileMutation } from './hooks';
import { formatEntryFileProblem } from './issues';

import type { IEntryImportCheckRef } from '@finny/shared';

import type { TImportEntriesInput, TImportEntriesValues } from './form-schemas';

/**
 * The "Nhập bút toán" dialog (UC 4.17 bước 2). A file refused by its name, by its size or by the
 * backend is told under the box and nothing is kept of it. When the connection is lost, "Nhập"
 * turns into "Tải lại": it empties the box, and the old file is never sent again by itself.
 */
export const useImportEntriesForm = (onChecked: (check: IEntryImportCheckRef) => void) => {
  const { t } = useTranslation(['entryImport', 'common']);
  const { t: tImport } = useTranslation('entryImport');
  const mutation = useCheckEntryImportFileMutation();
  const form = useForm<TImportEntriesValues, unknown, TImportEntriesInput>({
    resolver: zodResolver(importEntriesSchema),
    defaultValues: { file: null },
  });
  const file = useWatch({ control: form.control, name: 'file' });
  const fileName = file?.name ?? '';

  const getProblemText = (error: Error): string => {
    if (isConnectionLost(error)) return t('common:error.connectionLost');
    return (
      formatEntryFileProblem(error, fileName, tImport) ?? t(`common:${getErrorTextKey(error)}`)
    );
  };
  const invalid = form.formState.errors.file?.message;
  const refused = mutation.error ? getProblemText(mutation.error) : undefined;

  const chooseFile = (chosen: File | null): void => {
    mutation.reset();
    form.setValue('file', chosen, { shouldValidate: true });
  };

  const startOver = (): void => {
    mutation.reset();
    form.reset();
  };

  const submit = form.handleSubmit((values) => {
    mutation.mutate(values.file, { onSuccess: onChecked });
  });

  return {
    file,
    chooseFile,
    submit,
    startOver,
    isPending: mutation.isPending,
    isConnectionLost: isConnectionLost(mutation.error),
    errorText: invalid ? t(invalid, { fileName }) : refused,
  };
};
