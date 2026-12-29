import { useState } from 'react';

import { useControllableState } from '../../hooks';
import { cn, formatVnNumber, parseVnNumber, sanitizeNumberText } from '../../utils';
import { Input } from '../input';
import styles from './number-input.module.css';

import type { ComponentProps } from 'react';

type TNumberInputProps = Omit<
  ComponentProps<'input'>,
  'value' | 'defaultValue' | 'onChange' | 'type' | 'inputMode'
> & {
  value?: number | null;
  defaultValue?: number | null;
  /** The number typed, or null when the field is empty. */
  onValueChange?: (value: number | null) => void;
  /** Digits after the decimal comma (default 0: whole VND amounts). */
  fractionDigits?: number;
  /** Fewest digits after it once formatted (default all): 0 shows a whole number without ",00". */
  minFractionDigits?: number;
  allowNegative?: boolean;
};

/**
 * Figma "Number Input": right aligned, vi-VN format (1.250.000). The text is left as typed
 * while editing, so the caret never jumps, and formatted when the field loses focus.
 */
export const NumberInput = ({
  value,
  defaultValue = null,
  onValueChange,
  fractionDigits = 0,
  minFractionDigits = fractionDigits,
  allowNegative = false,
  className,
  onBlur,
  ...props
}: TNumberInputProps) => {
  const options = { fractionDigits, allowNegative };
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [draft, setDraft] = useState<string | null>(null);
  const text =
    draft ?? (current === null ? '' : formatVnNumber(current, fractionDigits, minFractionDigits));

  return (
    <Input
      className={cn(styles.number, className)}
      inputMode={fractionDigits > 0 ? 'decimal' : 'numeric'}
      value={text}
      onBlur={(event) => {
        setDraft(null);
        onBlur?.(event);
      }}
      onChange={(event) => {
        const next = sanitizeNumberText(event.target.value, options);
        setDraft(next);
        setCurrent(parseVnNumber(next, options));
      }}
      {...props}
    />
  );
};
