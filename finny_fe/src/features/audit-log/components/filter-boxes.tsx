import { useId, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, LimitedInput, Select, SelectOption } from '@mindra-ui';

import styles from './audit-log.module.css';

/** Value of the option that filters nothing: a select has no `null`. */
const ALL = '';

export interface IFilterChoice {
  value: string;
  label: string;
}

interface IFilterSelectProps {
  label: string;
  value: string | null;
  choices: IFilterChoice[];
  onChange: (value: string | null) => void;
}

/** A box that filters as soon as a choice is made (UC-02 step 4); "Tất cả" filters nothing. */
export const FilterSelect = ({ label, value, choices, onChange }: IFilterSelectProps) => {
  const { t } = useTranslation('auditLog');
  const id = useId();

  return (
    <Field className={styles.filter}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        id={id}
        onChange={(event) => onChange(event.target.value === ALL ? null : event.target.value)}
        value={value ?? ALL}
      >
        <SelectOption value={ALL}>{t('filter.all')}</SelectOption>
        {choices.map((choice) => (
          <SelectOption key={choice.value} value={choice.value}>
            {choice.label}
          </SelectOption>
        ))}
      </Select>
    </Field>
  );
};

interface ITypedFilterBoxProps {
  label: string;
  /** What the list is filtered by now. */
  value: string;
  maxLength: number;
  /** Told the text of the box once, when Enter is pressed or the box is left. */
  onCommit: (text: string) => void;
  /** What the box takes of a typed text; everything when left out. */
  clean?: (text: string) => string;
  inputMode?: 'numeric';
  errorText?: string;
}

/**
 * A typed box (UC-02 step 4): it filters on Enter or when it is left, not at each key, and once
 * for one text. A paste over its length is cut and said under the box (MSG-CHUNG-20).
 */
export const TypedFilterBox = ({
  label,
  value,
  maxLength,
  onCommit,
  clean,
  inputMode,
  errorText,
}: ITypedFilterBoxProps) => {
  const { t } = useTranslation('common');
  const id = useId();
  const errorId = `${id}-error`;
  const [text, setText] = useState(value);
  const [committed, setCommitted] = useState(value);
  const [lastValue, setLastValue] = useState(value);

  // A filter set from outside ("Xóa lọc", the back button) refills the box.
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
    setCommitted(value);
  }

  const commit = (): void => {
    if (text === committed) return;
    setCommitted(text);
    onCommit(text);
  };

  return (
    <Field className={styles.filter}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <LimitedInput
        aria-describedby={errorText ? errorId : undefined}
        aria-invalid={errorText ? true : undefined}
        cutNote={t('input.cut', { field: label, max: maxLength })}
        id={id}
        inputMode={inputMode}
        maxLength={maxLength}
        onBlur={commit}
        onChange={(event) => setText(clean ? clean(event.target.value) : event.target.value)}
        value={text}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit();
        }}
      />
      {errorText ? (
        <p className="mindra-text-sm-regular" id={errorId} role="alert">
          {errorText}
        </p>
      ) : null}
    </Field>
  );
};
