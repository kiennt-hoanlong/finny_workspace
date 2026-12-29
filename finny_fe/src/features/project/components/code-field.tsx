import { useRef } from 'react';

import { PROJECT_CODE_PATTERN } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { stripTypedCode } from '@/lib';
import { cn, Field, FieldError, FieldLabel, LimitedInput } from '@mindra-ui';

import styles from './project.module.css';

import type { ChangeEvent } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

interface ICodeFieldProps {
  id: string;
  label: string;
  maxLength: number;
  registration: UseFormRegisterReturn;
  error: string | undefined;
  /** The code of a used record stays as it is (QT-93 h). */
  isLocked: boolean;
  /** A paste is kept as it is and checked at once, to show what is wrong in red. */
  onPasted: () => void;
}

/**
 * A code box (FIN-02 mục 2.3 dòng 15): a character typed outside the rule is not taken; a pasted
 * code is kept as pasted and marked red with the sentence of the rule (TC R06, R29). What the
 * limit cut off is told as well.
 */
export const CodeField = ({
  id,
  label,
  maxLength,
  registration,
  error,
  isLocked,
  onPasted,
}: ICodeFieldProps) => {
  const { t: tCommon } = useTranslation('common');
  const isPasting = useRef(false);

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const wasPasted = isPasting.current;
    isPasting.current = false;
    if (!wasPasted) {
      // The box is not controlled: what it shows is what the form reads.
      Object.assign(event.target, {
        value: stripTypedCode(event.target.value, PROJECT_CODE_PATTERN),
      });
    }
    void registration.onChange(event).then(() => {
      if (wasPasted) onPasted();
    });
  };

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel className={styles.required} htmlFor={id}>
        {label}
      </FieldLabel>
      <LimitedInput
        aria-invalid={Boolean(error)}
        className={cn(isLocked && styles.readOnly)}
        cutNote={tCommon('input.cut', { field: label, max: maxLength })}
        id={id}
        maxLength={maxLength}
        readOnly={isLocked}
        {...registration}
        onChange={handleChange}
        onPaste={() => {
          isPasting.current = true;
        }}
      />
      <FieldError>{error}</FieldError>
    </Field>
  );
};
