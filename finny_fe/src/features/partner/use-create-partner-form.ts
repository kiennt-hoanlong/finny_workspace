import { useRef } from 'react';

import { useCheckPartnerCodeMutation } from './hooks';
import { getCodeToCheck } from './partner-form-errors';
import { submitPartnerForm, usePartnerForm } from './use-partner-form';

import type { IPartnerCodeCheck } from '@finny/shared';

import type { TPartnerFormInput } from './schemas';

/**
 * The form of "Thêm đối tác". UC 4.2 step 5 tells of a taken code (5c) before a value in the wrong
 * form (5d) and before the partners it may duplicate (5e), so "Lưu" asks about the code typed, then
 * checks the form with the answer. With no answer the form is checked without it: the backend
 * checks the code again when it adds the partner.
 */
export const useCreatePartnerForm = () => {
  const lastCheck = useRef<IPartnerCodeCheck | null>(null);
  const { mutate, isPending } = useCheckPartnerCodeMutation();
  const form = usePartnerForm(
    undefined,
    (code) => lastCheck.current?.isTaken === true && lastCheck.current.code === code,
  );

  const submit = (onValid: (input: TPartnerFormInput) => void): void => {
    const code = getCodeToCheck(form.getValues());
    if (code === null) {
      submitPartnerForm(form, onValid);
      return;
    }
    mutate(code, {
      onSuccess: (check) => {
        lastCheck.current = check;
      },
      onSettled: () => {
        submitPartnerForm(form, onValid);
      },
    });
  };

  return { form, submit, isCheckingCode: isPending };
};
