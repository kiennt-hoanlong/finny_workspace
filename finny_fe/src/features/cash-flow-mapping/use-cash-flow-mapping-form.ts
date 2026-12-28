import { CASH_FLOW_MAPPING_REQUIRED_FIELDS, EApiErrorCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { hasErrorCode } from '@/lib';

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
 * field, such as 5a, shows above the buttons. A field is marked only while it holds what was sent
 * (FIN-01 mục 6 dòng 8).
 */
export const useCashFlowMappingFieldErrors = (
  form: TCashFlowMappingForm,
  saveError: unknown,
  sentValues: ICashFlowMappingFormValues | null,
) => {
  const { t } = useTranslation('cashFlowMapping');
  const errorText = useCashFlowMappingErrorText();
  const values = form.watch();
  const refusedFields = getCashFlowMappingErrorFields(saveError);
  const marked = refusedFields.filter((field) => sentValues?.[field] === values[field]);
  const [first] = marked;
  const refusal = saveError ? errorText(saveError) : null;

  // The refusal names its first empty field, which may have been filled in since.
  const isEmptyRefused = hasErrorCode(saveError, EApiErrorCode.CashFlowMappingFieldRequired);
  const emptyField = CASH_FLOW_MAPPING_REQUIRED_FIELDS.find((field) => field === first);
  const sentence = isEmptyRefused && emptyField ? t(`error.required.${emptyField}`) : refusal;

  return {
    propsOf: (field: TCashFlowMappingField) => ({
      isInvalid: marked.includes(field),
      errorText: field === first ? sentence : null,
    }),
    refusal: refusedFields.length === 0 ? refusal : null,
  };
};

export type TCashFlowMappingFieldErrors = ReturnType<typeof useCashFlowMappingFieldErrors>;
