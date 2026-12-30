import { useId } from 'react';

import { CASH_FLOW_REASON_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, LimitedInput } from '@mindra-ui';

import type { UseFormRegisterReturn } from 'react-hook-form';

interface IReasonFieldProps {
  registration: UseFormRegisterReturn;
  /** The i18n key of the message of the form schema. */
  error?: string;
}

/** "Lý do" of a change of indicator: never required (Bảng 4.14 dòng 8). */
export const ReasonField = ({ registration, error }: IReasonFieldProps) => {
  const { t } = useTranslation(['cashFlow', 'common']);
  const id = useId();
  const label = t('form.reason');
  const limit = { field: label, max: CASH_FLOW_REASON_MAX_LENGTH };

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <LimitedInput
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={Boolean(error)}
        autoComplete="off"
        cutNote={t('common:input.cut', limit)}
        id={id}
        maxLength={CASH_FLOW_REASON_MAX_LENGTH}
        placeholder={t('form.reasonPlaceholder')}
        {...registration}
      />
      {error ? <FieldError id={`${id}-error`}>{t(error, limit)}</FieldError> : null}
    </Field>
  );
};
