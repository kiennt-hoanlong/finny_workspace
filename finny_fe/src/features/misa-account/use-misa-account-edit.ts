import { zodResolver } from '@hookform/resolvers/zod';
import { useController, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { isConnectionLost } from '@/lib';

import { useFinnyAccountChoicesQuery, useUpdateMisaAccountMutation } from './hooks';
import { getFinnyAccountErrorText } from './misa-account-error-text';
import { misaAccountFormSchema } from './schemas';
import { useMisaAccountErrorText } from './use-misa-account-error-text';

import type { IMisaAccount } from '@finny/shared';

import type { ILookupOption } from '@mindra-ui';

import type { TMisaAccountSaved } from './hooks';
import type { TMisaAccountFormValues } from './schemas';

/** The account the row has now, shown even when it can no longer be chosen (kiểm thêm 13). */
const toCurrentOption = ({ finnyAccount }: IMisaAccount): ILookupOption | undefined =>
  finnyAccount
    ? { value: finnyAccount.id, code: finnyAccount.code, name: finnyAccount.name }
    : undefined;

/**
 * The form of "Sửa" (bước 3, 4): the choices, what is chosen, and where a refusal goes. 3a and 3b
 * stay under the field while it holds the account that was sent; any other shows in the dialog.
 */
export const useMisaAccountEdit = (row: IMisaAccount, onSaved: TMisaAccountSaved) => {
  const { t } = useTranslation('misaAccount');
  const errorText = useMisaAccountErrorText();
  const choices = useFinnyAccountChoicesQuery();
  const update = useUpdateMisaAccountMutation(onSaved);
  const { control, formState, handleSubmit } = useForm<TMisaAccountFormValues>({
    resolver: zodResolver(misaAccountFormSchema),
    defaultValues: { finnyAccountId: row.finnyAccount?.id ?? '' },
  });
  const { field } = useController({ control, name: 'finnyAccountId' });

  const current = toCurrentOption(row);
  const offered = choices.data ?? [];
  const chosen = [...offered, ...(current ? [current] : [])].find(
    ({ value }) => value === field.value,
  );
  const required = formState.errors.finnyAccountId?.message;
  const refused = getFinnyAccountErrorText(update.error, chosen?.code ?? '', t);
  const isAsSent = update.variables?.input.finnyAccountId === field.value;
  const refusedNow = isAsSent ? (refused ?? undefined) : undefined;

  const saveError = update.error && refused === null ? errorText(update.error) : null;
  const isOffline = choices.isError && isConnectionLost(choices.error);
  const choicesError = choices.isError && !isOffline ? errorText(choices.error) : null;
  const reload = (): void => {
    void choices.refetch();
  };

  return {
    field,
    chosen,
    offered,
    isLoadingChoices: choices.isPending,
    isDirty: formState.isDirty,
    isSaving: update.isPending,
    fieldError: required ? t(required, { code: row.code }) : refusedNow,
    /** Why nothing was saved, or why the accounts could not be read. */
    dialogError: saveError ?? choicesError,
    /** The accounts could not be read since Finny did not answer: asks for them again. */
    reloadChoices: isOffline ? reload : null,
    submit: handleSubmit(({ finnyAccountId }) =>
      update.mutate({ id: row.id, input: { finnyAccountId, expectedUpdatedAt: row.updatedAt } }),
    ),
  };
};
