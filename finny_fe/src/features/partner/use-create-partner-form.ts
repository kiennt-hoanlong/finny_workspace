import { useRef } from 'react';

import { getCodeToCheck } from './partner-form-errors';
import { submitPartnerForm, usePartnerForm } from './use-partner-form';
import { useCheckPartnerCodeMutation } from './use-partner-form-requests';

import type { IPartnerCodeCheck } from '@finny/shared';

import type { TPartnerFormField } from './partner-form-errors';
import type { TPartnerFormInput, TPartnerFormValues } from './schemas';

const isUnchanged = (before: TPartnerFormValues, now: TPartnerFormValues): boolean =>
  (Object.keys(before) as TPartnerFormField[]).every((field) => before[field] === now[field]);

/**
 * The form of "Thêm đối tác". UC 4.2 step 5 tells of a taken code (5c) before a value in the wrong
 * form (5d) and before the partners it may duplicate (5e), so "Lưu" asks about the code typed, then
 * checks the form with the answer. With no answer the form is checked without it: the backend
 * checks the code again when it adds the partner. A box typed in while the code is asked about
 * holds what "Lưu" was not pressed for, a code half typed maybe: the form then waits for the next.
 * `preset`: what the boxes hold at first, see `usePartnerForm`.
 */
export const useCreatePartnerForm = (preset?: Partial<TPartnerFormValues>) => {
  const lastCheck = useRef<IPartnerCodeCheck | null>(null);
  const { mutate, isPending } = useCheckPartnerCodeMutation();
  const form = usePartnerForm({
    preset,
    isCodeTaken: (code) => lastCheck.current?.isTaken === true && lastCheck.current.code === code,
  });

  const submit = (onValid: (input: TPartnerFormInput) => void): void => {
    const pressed = form.getValues();
    const code = getCodeToCheck(pressed);
    if (code === null) {
      submitPartnerForm(form, onValid);
      return;
    }
    mutate(code, {
      onSuccess: (check) => {
        lastCheck.current = check;
      },
      onSettled: () => {
        if (isUnchanged(pressed, form.getValues())) submitPartnerForm(form, onValid);
      },
    });
  };

  return { form, submit, isCheckingCode: isPending };
};
