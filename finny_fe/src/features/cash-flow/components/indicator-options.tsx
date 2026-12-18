import { SelectOption } from '@mindra-ui';

import type { IIndicatorChoice } from '../use-indicator-choices';

/**
 * The options of a select of indicators, written straight into the `Select`: it reads its options
 * from its own children. The empty first one shows a line "Chưa phân loại" until one is chosen.
 */
export const indicatorOptions = (choices: readonly IIndicatorChoice[], placeholder: string) => [
  <SelectOption key="" disabled value="">
    {placeholder}
  </SelectOption>,
  ...choices.map(({ value, label }) => (
    <SelectOption key={value} value={value}>
      {label}
    </SelectOption>
  )),
];
