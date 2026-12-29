import { useTranslation } from 'react-i18next';

import { filterTypedCode } from '@/lib';

import { CompanyTextField } from './company-form-field';

import type { UseFormRegisterReturn } from 'react-hook-form';

const DIGIT = /^\d$/;
const DIGIT_OR_COMMA = /^[\d,]$/;

interface IOwnershipRatioFieldProps {
  error: string | undefined;
  inputProps: UseFormRegisterReturn;
}

/** "Tỷ lệ sở hữu của công ty mẹ": takes digits and one comma as it is typed (UC 4.6, 4c). */
export const OwnershipRatioField = ({ error, inputProps }: IOwnershipRatioFieldProps) => {
  const { t } = useTranslation('company');

  return (
    <CompanyTextField
      error={error}
      id="company-ownership-ratio"
      label={t('form.ownershipRatio')}
      inputProps={{
        inputMode: 'decimal',
        ...inputProps,
        onChange: (event) => {
          const hasSecondComma = event.target.value.split(',').length > 2;
          filterTypedCode(event, hasSecondComma ? DIGIT : DIGIT_OR_COMMA);
          void inputProps.onChange(event);
        },
      }}
    />
  );
};
