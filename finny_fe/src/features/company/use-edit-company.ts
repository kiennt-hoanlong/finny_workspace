import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { pickDrawnFieldErrors } from '@/lib';
import { useToast } from '@mindra-ui';

import {
  composeCompanyFieldErrorText,
  EDIT_COMPANY_DRAWN_ERRORS,
  toEditCompanyFormValues,
  toUpdateCompanyInput,
} from './format';
import { useUpdateCompanyMutation } from './hooks';
import { composeEditCompanyFormSchema } from './schemas';
import { useCompanySaveErrorText } from './use-company-save-error-text';

import type { ICompanyDetail } from '@finny/shared';

import type { TEditCompanyFormInput, TEditCompanyFormValues } from './schemas';

/**
 * The form of "Sửa pháp nhân" (FIN-01 UC 4.6, edit flow): filled with `company`, saved with the
 * `updatedAt` it was opened with. A refused field shows its sentence of UC 4.6 under it; any other
 * refusal shows above the fields (`saveErrorText`). A save closes it with `onSaved` and a toast
 * (Figma 822:12494).
 */
export const useEditCompany = (company: ICompanyDetail, onSaved: () => void) => {
  const { t } = useTranslation(['company', 'common']);
  // What the form opened on, whatever the page reads again behind it: a save is refused when the
  // company has been saved since.
  const [opened] = useState(company);
  const form = useForm<TEditCompanyFormValues, unknown, TEditCompanyFormInput>({
    resolver: zodResolver(composeEditCompanyFormSchema(opened)),
    defaultValues: toEditCompanyFormValues(opened),
  });
  const { mutate, isPending, error, variables } = useUpdateCompanyMutation();
  const { showToast } = useToast();
  const saveErrorText = useCompanySaveErrorText();

  const save = ({ evidenceFile, ...input }: TEditCompanyFormInput): void =>
    mutate(
      { id: opened.id, input: toUpdateCompanyInput(input, opened), evidenceFile },
      {
        onSuccess: (saved) => {
          onSaved();
          showToast(t('toast.saved', { code: saved.code }));
        },
        onError: (failure) =>
          pickDrawnFieldErrors(failure, EDIT_COMPANY_DRAWN_ERRORS).forEach(({ field, key }) =>
            form.setError(field, { type: 'server', message: key }),
          ),
      },
    );

  /** The sentence under `field`, naming `label` (4a) and what the refusal quotes. */
  const errorText = (field: keyof TEditCompanyFormInput, label = ''): string | undefined =>
    composeCompanyFieldErrorText(t, {
      message: form.formState.errors[field]?.message,
      error,
      field,
      label,
    });

  return {
    form,
    save: form.handleSubmit(save),
    isSaving: isPending,
    errorText,
    evidenceFailure: { error, file: variables?.evidenceFile ?? null },
    saveErrorText: saveErrorText(error),
  };
};

export type TEditCompanyApi = ReturnType<typeof useEditCompany>;
