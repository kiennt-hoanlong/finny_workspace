import { useId } from 'react';

import { countCharacters, JOURNAL_LINE_DESCRIPTION_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, LimitedInput } from '@mindra-ui';

interface ILineDescriptionFieldProps {
  value: string;
  onChange: (description: string) => void;
  className?: string;
}

/**
 * "Diễn giải dòng" in the detail of a row (Bảng 4.2b row 14). Only one saved while the limit was
 * higher is over it: the box says so as the detail opens, and not first when "Lưu" is refused.
 */
export const LineDescriptionField = ({
  value,
  onChange,
  className,
}: ILineDescriptionFieldProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const label = t('entryForm.lines.lineDescription');
  const maxLength = JOURNAL_LINE_DESCRIPTION_MAX_LENGTH;
  const isTooLong = countCharacters(value) > maxLength;
  const limit = { field: label, max: maxLength };
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <LimitedInput
        aria-describedby={isTooLong ? `${id}-error` : undefined}
        aria-invalid={isTooLong || undefined}
        cutNote={isTooLong ? null : t('common:input.cut', limit)}
        id={id}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      />
      <FieldError id={`${id}-error`}>
        {isTooLong ? t('common:input.tooLong', limit) : undefined}
      </FieldError>
    </Field>
  );
};
