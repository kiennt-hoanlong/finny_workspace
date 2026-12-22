import {
  useChangeNumberingFromDateMutation,
  useCheckNumberingChangeMutation,
  useSetupNumberingMutation,
} from './hooks';
import { useNumberingErrorText } from './use-numbering-error-text';

import type { INumberingRow, INumberingRuleInput } from '@finny/shared';

import type { TNumberingRuleForm } from './use-numbering-rule-form';

/**
 * The write of the dialog: Thiết lập, or Đổi từ ngày with its checks before the question (bước 3).
 * A refusal about a field is told under it; any other above the buttons.
 */
export const useNumberingRuleWrite = (
  { form, isChange }: TNumberingRuleForm,
  onDone: (saved: INumberingRow, input: INumberingRuleInput) => void,
) => {
  const errorText = useNumberingErrorText();
  const setup = useSetupNumberingMutation(onDone);
  const change = useChangeNumberingFromDateMutation(onDone);
  const changeCheck = useCheckNumberingChangeMutation();
  const mutation = isChange ? change : setup;
  const failure = changeCheck.error ?? mutation.error;
  const refused = failure ? errorText(failure) : null;

  const handleRefusal = (error: Error): void => {
    const { field, text } = errorText(error);
    if (field) form.setError(field, { type: 'server', message: text });
  };

  /** `onRefused` runs before the refusal is shown, e.g. to close the question. */
  const send = (input: INumberingRuleInput, onRefused?: () => void): void => {
    mutation.mutate(input, {
      onError: (error) => {
        onRefused?.();
        handleRefusal(error);
      },
    });
  };

  /** Đổi từ ngày: `onPassed` (the question) only once every check passed. */
  const check = (input: INumberingRuleInput, onPassed: () => void): void => {
    change.reset();
    changeCheck.mutate(input, { onSuccess: onPassed, onError: handleRefusal });
  };

  return {
    send,
    check,
    isPending: mutation.isPending || changeCheck.isPending,
    refusal: refused?.field === null ? refused.text : null,
  };
};
