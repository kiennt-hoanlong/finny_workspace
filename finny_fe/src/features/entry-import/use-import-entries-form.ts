import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey, isConnectionLost, useFormLeave } from '@/lib';

import { importEntriesSchema } from './form-schemas';
import { useCheckEntryImportFileMutation } from './hooks';
import { formatEntryFileProblem } from './issues';

import type { IEntryImportCheckRef } from '@finny/shared';

import type { TImportEntriesInput, TImportEntriesValues } from './form-schemas';

interface IImportEntriesFormOptions {
  onClose: () => void;
  /** The file was kept: the check to go on with. */
  onChecked: (check: IEntryImportCheckRef) => void;
}

/**
 * The "Nhập bút toán" dialog (UC 4.17 bước 2). A file refused by its name, by its size or by the
 * backend is told under the box and nothing is kept of it. When the connection is lost, "Nhập"
 * turns into "Tải lại": it empties the box, and the old file is never sent again by itself. A file
 * chosen is asked about before it is lost (MSG-CHUNG-37), as in "Nhập bảng lương".
 */
export const useImportEntriesForm = ({ onClose, onChecked }: IImportEntriesFormOptions) => {
  const { t } = useTranslation(['entryImport', 'common']);
  const { t: tImport } = useTranslation('entryImport');
  const mutation = useCheckEntryImportFileMutation();
  const form = useForm<TImportEntriesValues, unknown, TImportEntriesInput>({
    resolver: zodResolver(importEntriesSchema),
    defaultValues: { file: null },
  });
  const { errors, isDirty } = form.formState;
  const leaving = useFormLeave({ isDirty, onClose });
  const file = useWatch({ control: form.control, name: 'file' });
  const fileName = file?.name ?? '';

  const getProblemText = (error: Error): string => {
    if (isConnectionLost(error)) return t('common:error.connectionLost');
    return (
      formatEntryFileProblem(error, fileName, tImport) ?? t(`common:${getErrorTextKey(error)}`)
    );
  };
  const invalid = errors.file?.message;
  const refused = mutation.error ? getProblemText(mutation.error) : undefined;

  const chooseFile = (chosen: File | null): void => {
    mutation.reset();
    form.setValue('file', chosen, { shouldDirty: true, shouldValidate: true });
  };

  const startOver = (): void => {
    mutation.reset();
    form.reset();
  };

  const finish = (check: IEntryImportCheckRef): void => {
    // The check opens on its page: nothing is unsaved any more.
    leaving.release();
    onChecked(check);
  };
  const submit = form.handleSubmit((values) => {
    mutation.mutate(values.file, { onSuccess: finish });
  });

  return {
    file,
    chooseFile,
    submit,
    startOver,
    requestClose: leaving.requestClose,
    leaveQuestion: leaving.question,
    isPending: mutation.isPending,
    isConnectionLost: isConnectionLost(mutation.error),
    errorText: invalid ? t(invalid, { fileName }) : refused,
  };
};
