import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { pickDrawnFieldErrors } from '@/lib';

import { EDIT_COMPANY_DRAWN_ERRORS, toEditCompanyFormValues, toUpdateCompanyInput } from './format';
import { useUpdateCompanyMutation } from './hooks';
import { editCompanyFormSchema } from './schemas';

import type { ICompanyDetail } from '@finny/shared';

import type { TEditCompanyFormInput, TEditCompanyFormValues } from './schemas';

/**
 * The form of "Sửa pháp nhân" (FIN-01 UC 4.6, edit flow): filled with `company`, saved with the
 * `updatedAt` it was opened with. A refusal shows only the sentence the design draws (S1b); for
 * any other the dialog stays as it is (plan B1). A save closes it with `onSaved`.
 */
export const useEditCompany = (company: ICompanyDetail, onSaved: () => void) => {
  const { t } = useTranslation('company');
  const form = useForm<TEditCompanyFormValues, unknown, TEditCompanyFormInput>({
    resolver: zodResolver(editCompanyFormSchema),
    defaultValues: toEditCompanyFormValues(company),
  });
  const { mutate, isPending, error } = useUpdateCompanyMutation();

  const save = (input: TEditCompanyFormInput): void =>
    mutate(
      { id: company.id, input: toUpdateCompanyInput(input, company) },
      {
        onSuccess: onSaved,
        onError: (failure) =>
          pickDrawnFieldErrors(failure, EDIT_COMPANY_DRAWN_ERRORS).forEach(({ field, key }) =>
            form.setError(field, { type: 'server', message: key }),
          ),
      },
    );

  /** The sentence under `field`, with the person the refusal names. */
  const errorText = (field: keyof TEditCompanyFormInput): string | undefined => {
    const message = form.formState.errors[field]?.message;
    if (!message) return undefined;
    const refused = pickDrawnFieldErrors(error, EDIT_COMPANY_DRAWN_ERRORS).find(
      (entry) => entry.field === field,
    );
    return t(message, { name: refused?.mentions.join(', ') });
  };

  return { form, save: form.handleSubmit(save), isSaving: isPending, errorText };
};

export type TEditCompanyApi = ReturnType<typeof useEditCompany>;
