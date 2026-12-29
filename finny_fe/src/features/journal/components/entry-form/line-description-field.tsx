import { useId } from 'react';

import { JOURNAL_LINE_DESCRIPTION_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, LimitedInput } from '@mindra-ui';

interface ILineDescriptionFieldProps {
  value: string;
  onChange: (description: string) => void;
  className?: string;
}

/** "Diễn giải dòng" in the detail of a row (Bảng 4.2b row 14). */
export const LineDescriptionField = ({
  value,
  onChange,
  className,
}: ILineDescriptionFieldProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const label = t('entryForm.lines.lineDescription');
  const maxLength = JOURNAL_LINE_DESCRIPTION_MAX_LENGTH;
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <LimitedInput
        cutNote={t('common:input.cut', { field: label, max: maxLength })}
        id={id}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      />
    </Field>
  );
};
