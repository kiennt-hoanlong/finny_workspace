import { useId, useRef } from 'react';

import { useTranslation } from 'react-i18next';

import { DateInput, Field, FieldError, FieldLabel } from '@mindra-ui';

interface IHistoryDayFieldProps {
  label: string;
  /** The day text is no real day (MSG-CHUNG-16). */
  isInvalid: boolean;
  onDay: (day: string | null) => void;
  onText: (text: string) => void;
}

/**
 * One end of the range. A typed day counts once Enter is pressed or the box is left; a day picked
 * in the calendar counts at once.
 */
export const HistoryDayField = ({ label, isInvalid, onDay, onText }: IHistoryDayFieldProps) => {
  const { t } = useTranslation('common');
  const id = useId();
  // `DateInput` reports typed and picked days alike: only a typed one comes with the box focused.
  const isTyping = useRef(false);

  return (
    <Field data-invalid={isInvalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <DateInput
        aria-describedby={isInvalid ? `${id}-error` : undefined}
        id={id}
        pickerLabel={t('history.pickDate')}
        onBlur={(event) => {
          isTyping.current = false;
          onText(event.target.value);
        }}
        onFocus={() => {
          isTyping.current = true;
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') onText(event.currentTarget.value);
        }}
        onValueChange={(day) => {
          if (!isTyping.current) onDay(day);
        }}
        {...(isInvalid ? { 'aria-invalid': true } : {})}
      />
      {isInvalid ? (
        <FieldError id={`${id}-error`}>{t('history.invalidDay', { field: label })}</FieldError>
      ) : null}
    </Field>
  );
};
