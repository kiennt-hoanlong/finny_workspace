import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { getCashFlowMappingErrorFields } from './cash-flow-mapping-error-text';
import { toFormValues } from './cash-flow-mapping-view';
import { cashFlowMappingFormSchema } from './schemas';
import { useCashFlowMappingErrorText } from './use-cash-flow-mapping-error-text';

import type { ICashFlowMapping, ICashFlowMappingInput } from '@finny/shared';

import type { TCashFlowMappingField } from './cash-flow-mapping-error-text';
import type { ICashFlowMappingFormValues } from './schemas';

/** The form of Bảng 4.19a. */
export const useCashFlowMappingForm = (row: ICashFlowMapping | null) =>
  useForm<ICashFlowMappingFormValues, unknown, ICashFlowMappingInput>({
    resolver: zodResolver(cashFlowMappingFormSchema),
    defaultValues: toFormValues(row),
  });

export type TCashFlowMappingForm = ReturnType<typeof useCashFlowMappingForm>;

/**
 * Every field a refusal of "Lưu" marks, the sentence under the first of them (5e); a refusal of no
 * field, such as 5a, shows above the buttons.
 */
export const useCashFlowMappingFieldErrors = (saveError: unknown) => {
  const errorText = useCashFlowMappingErrorText();
  const marked = getCashFlowMappingErrorFields(saveError);
  const [first] = marked;
  const sentence = saveError ? errorText(saveError) : null;

  return {
    propsOf: (field: TCashFlowMappingField) => ({
      isInvalid: marked.includes(field),
      errorText: field === first ? sentence : null,
    }),
    refusal: first ? null : sentence,
  };
};

export type TCashFlowMappingFieldErrors = ReturnType<typeof useCashFlowMappingFieldErrors>;
