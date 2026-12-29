import { useState } from 'react';

import { cn, formatVnDecimal, parseVnDecimal, sanitizeNumberText } from '../../utils';
import { Input } from '../input';
import styles from './number-input.module.css';

import type { ChangeEvent, ComponentProps } from 'react';

export type TDecimalInputProps = Omit<
  ComponentProps<'input'>,
  'value' | 'defaultValue' | 'onChange' | 'type' | 'inputMode'
> & {
  /** A decimal string (`1250.5`), which holds every digit of a long number; null when empty. */
  value: string | null;
  onValueChange?: (value: string | null) => void;
  /** Digits after the decimal comma (default 0: whole VND amounts). */
  fractionDigits?: number;
  /** Fewest digits after it once formatted (default all): 0 shows a whole number without ",00". */
  minFractionDigits?: number;
  /**
   * The most digits before the decimal comma: the field does not take one more as it is typed. A
   * longer number put in whole stays, for the rules of the form to refuse.
   */
  maxDigits?: number;
  allowNegative?: boolean;
};

/** The zeros in front are not counted. */
const countWholeDigits = (text: string): number => {
  const [whole = ''] = text.split(',');
  return whole.replace(/\D/g, '').replace(/^0+/, '').length;
};

/**
 * One character from a key. A paste, a drop, and text put in whole (dictation, a text expander) are
 * not: a number that is refused stays to be seen.
 */
const isTyped = ({ nativeEvent, target }: ChangeEvent<HTMLInputElement>, text: string): boolean => {
  if (!(nativeEvent instanceof InputEvent)) return false;
  // An input method sends all it is composing, so the field tells what it added.
  if (nativeEvent.inputType === 'insertCompositionText') {
    return target.value.length === text.length + 1;
  }
  return nativeEvent.inputType === 'insertText' && nativeEvent.data?.length === 1;
};

/** Puts back the text the field held before the character just typed, the caret where it was. */
const takeBack = (event: ChangeEvent<HTMLInputElement>, text: string): void => {
  const field = event.target;
  const added = field.value.length - text.length;
  const caret = (field.selectionStart ?? field.value.length) - added;
  // Not `setRangeText`: React would not see it, and would miss the same digit typed again.
  field.value = text;
  field.setSelectionRange(caret, caret);
};

/**
 * Figma "Number Input" over a decimal string: right aligned, vi-VN format (1.250.000). The text is
 * left as typed while editing, so the caret never jumps, and formatted when the field loses focus.
 */
export const DecimalInput = ({
  value,
  onValueChange,
  fractionDigits = 0,
  minFractionDigits = fractionDigits,
  maxDigits = Infinity,
  allowNegative = false,
  className,
  onBlur,
  ...props
}: TDecimalInputProps) => {
  const options = { fractionDigits, allowNegative };
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? (value === null ? '' : formatVnDecimal(value, minFractionDigits));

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
        const isTooLong = countWholeDigits(next) > Math.max(maxDigits, countWholeDigits(text));
        if (isTooLong && isTyped(event, text)) {
          takeBack(event, text);
          return;
        }
        setDraft(next);
        onValueChange?.(parseVnDecimal(next, options));
      }}
      {...props}
    />
  );
};
