import { useState } from 'react';

import {
  EApiErrorCode,
  ECompanyRole,
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_NAME_MAX_LENGTH,
} from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  getErrorTextKey,
  hasErrorCode,
  isConnectionLost,
  useRoleNames,
  useUnsavedChanges,
} from '@/lib';

import { findRoleChange, getErrorMentions } from './format';
import { useUpdateRole } from './hooks';
import { roleFormSchema } from './schemas';

import type { IRoleReading, IRoleSummary, IUpdateRoleInput } from '@finny/shared';

import type { IRoleFormValues } from './schemas';

/** The two refusals of a name (S1b), each with the sentence that names who has it. */
const NAME_REFUSALS = [
  { code: EApiErrorCode.RoleNameTaken, key: 'edit.error.nameTaken' },
  { code: EApiErrorCode.RoleNameIsMenuName, key: 'edit.error.nameIsMenuName' },
] as const;

const FIELDS = {
  name: { key: 'edit.name', max: ROLE_NAME_MAX_LENGTH },
  description: { key: 'edit.note', max: ROLE_DESCRIPTION_MAX_LENGTH },
} as const satisfies Record<keyof IRoleFormValues, { key: string; max: number }>;

/**
 * The form that edits the name and the description of a role (FIN-01 UC 4.11, Bảng 4.11e). A
 * refused name is said under its box, every other failure at the foot of the form, which keeps
 * what was typed (Z1a). Nothing is sent again on its own.
 */
export const useEditRole = (summary: IRoleSummary, onSaved: (name: string) => void) => {
  const { t } = useTranslation(['role', 'common']);
  const { nameOf } = useRoleNames();
  // What the form opened on, whatever the page reads again behind it: a save is refused when the
  // role has been saved since (mục 6 dòng 7).
  const [expected] = useState<IRoleReading>(() => ({
    name: summary.name,
    description: summary.description,
  }));
  const { register, handleSubmit, formState } = useForm<IRoleFormValues, unknown, IUpdateRoleInput>(
    {
      resolver: zodResolver(roleFormSchema),
      defaultValues: { name: summary.name, description: summary.description ?? '' },
    },
  );
  const { mutate, reset, error, isPending } = useUpdateRole((input) => onSaved(input.name));
  useUnsavedChanges(formState.isDirty);

  const refusal = NAME_REFUSALS.find(({ code }) => hasErrorCode(error, code));
  // Without a name to quote the sentence says nothing: it is told as a save that failed.
  const [holder] = getErrorMentions(error);
  const nameRefusal = refusal && holder ? t(refusal.key, { name: holder }) : undefined;

  const getFailureText = (): string | undefined => {
    if (!error || nameRefusal) return undefined;
    if (isConnectionLost(error)) return t('edit.error.connectionLost');
    const roleChange = findRoleChange(error);
    if (roleChange) {
      const { role = '', holds = '' } = roleChange.values;
      return t(roleChange.key, {
        ...roleChange.values,
        role: nameOf(summary.role, role),
        // Only an administrator edits a role (QT-32): the server names that role alone.
        holds: nameOf(ECompanyRole.CompanyAdmin, holds),
      });
    }
    const key = getErrorTextKey(error);
    return key === 'error.unexpected' ? t('edit.error.notSaved') : t(key, { ns: 'common' });
  };
  const fieldText = (field: keyof IRoleFormValues) => ({
    field: t(FIELDS[field].key),
    max: FIELDS[field].max,
  });

  return {
    /** Another name is not the one that was refused: the sentence goes with it. */
    registerName: () =>
      register('name', {
        onChange: () => {
          if (nameRefusal) reset();
        },
      }),
    registerDescription: () => register('description'),
    submit: handleSubmit((input) => mutate({ role: summary.role, input: { ...input, expected } })),
    isDirty: formState.isDirty,
    isSaving: isPending,
    failureText: getFailureText(),
    /** MSG-CHUNG-20, for a paste that was cut. */
    getCutNote: (field: keyof IRoleFormValues): string => t('edit.error.cut', fieldText(field)),
    getFieldError: (field: keyof IRoleFormValues): string | undefined => {
      const message = formState.errors[field]?.message;
      if (message) return t(message, fieldText(field));
      return field === 'name' ? nameRefusal : undefined;
    },
  };
};
