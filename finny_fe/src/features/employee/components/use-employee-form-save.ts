import { useState } from 'react';

import {
  useCreateEmployeeMutation,
  useCreatePriorLeaverMutation,
  useUpdateEmployeeMutation,
} from '../hooks';

import type { IEmployeeDetail } from '@finny/shared';

import type { TEmployeeFormInput } from '../schemas';

/** An edit leaves a personal number left empty as it is stored (IUpdateEmployeeInput). */
const keep = (value: string | null): string | null | undefined => value ?? undefined;

/**
 * "Lưu" of the record form: an edit, a new record, or the record of a prior leaver, which has its own
 * route (QT-43.8).
 */
export const useEmployeeFormSave = (
  employee: IEmployeeDetail | undefined,
  onSaved: (saved: IEmployeeDetail) => void,
) => {
  // What the form opened on, whatever the page reads again behind it: a save is refused when the
  // record has been saved since.
  const [opened] = useState(employee);
  const create = useCreateEmployeeMutation();
  const createPriorLeaver = useCreatePriorLeaverMutation();
  const update = useUpdateEmployeeMutation();

  const save = ({
    isPriorLeaver,
    resignationDate,
    userId,
    code,
    ...input
  }: TEmployeeFormInput): void => {
    if (opened) {
      update.mutate(
        {
          id: opened.id,
          input: {
            ...input,
            // The release before refuses a body with a code: only a changed one is sent.
            code: code === opened.code ? undefined : code,
            userId,
            citizenId: keep(input.citizenId),
            personalTaxCode: keep(input.personalTaxCode),
            socialInsuranceNo: keep(input.socialInsuranceNo),
            updatedAt: opened.updatedAt,
          },
        },
        { onSuccess: onSaved },
      );
      return;
    }
    if (isPriorLeaver) {
      createPriorLeaver.mutate({ ...input, code, resignationDate }, { onSuccess: onSaved });
      return;
    }
    create.mutate({ ...input, code, userId }, { onSuccess: onSaved });
  };

  return {
    save,
    failure: create.error ?? createPriorLeaver.error ?? update.error,
    isPending: create.isPending || createPriorLeaver.isPending || update.isPending,
    /**
     * The sentences of the last save go: they were about the other kind of record, or about boxes the
     * form has just checked itself.
     */
    forgetFailure: () => {
      create.reset();
      createPriorLeaver.reset();
      update.reset();
    },
  };
};
