import { useState } from 'react';

/** Every digit written out, no exponent however long: `1250.5`. */
const toDecimal = (value: number, fractionDigits: number): string =>
  value.toLocaleString('en-US', { maximumFractionDigits: fractionDigits, useGrouping: false });

const toNumber = (decimal: string): number | null => {
  const value = Number(decimal);
  return Number.isFinite(value) ? value : null;
};

/**
 * A number as the decimal string its field works on. What was typed stays for as long as it is the
 * number: past 2^53 a JavaScript number drops digits, and the field would show others than typed.
 */
export const useNumberText = (
  value: number | null,
  onChange: (value: number | null) => void,
  fractionDigits: number,
) => {
  const [typed, setTyped] = useState<string | null>(null);

  const getText = (): string | null => {
    if (value === null) return null;
    return typed !== null && toNumber(typed) === value ? typed : toDecimal(value, fractionDigits);
  };

  const change = (next: string | null): void => {
    setTyped(next);
    onChange(next === null ? null : toNumber(next));
  };

  return [getText(), change] as const;
};
