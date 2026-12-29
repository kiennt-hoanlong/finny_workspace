import { useControllableState, useNumberText } from '../../hooks';
import { DecimalInput } from './decimal-input';

import type { TDecimalInputProps } from './decimal-input';

type TNumberInputProps = Omit<TDecimalInputProps, 'value' | 'onValueChange'> & {
  value?: number | null;
  defaultValue?: number | null;
  /** The number typed, or null when the field is empty. */
  onValueChange?: (value: number | null) => void;
};

/** `DecimalInput` over a number, for an amount a JavaScript number holds. */
export const NumberInput = ({
  value,
  defaultValue = null,
  onValueChange,
  fractionDigits = 0,
  ...props
}: TNumberInputProps) => {
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [text, changeText] = useNumberText(current, setCurrent, fractionDigits);
  return (
    <DecimalInput
      fractionDigits={fractionDigits}
      onValueChange={changeText}
      value={text}
      {...props}
    />
  );
};
