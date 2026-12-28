import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Select, SelectOption } from '@mindra-ui';

import type { ComponentProps } from 'react';

interface IOptionFilterProps extends ComponentProps<typeof Select> {
  /** The filter the address holds; empty when it keeps everyone. */
  value: string;
  /** The values the server offers; `undefined` until they are read. */
  offered: string[] | undefined;
  isReading: boolean;
  /** The text of an option: the name of the filter with that of its value. */
  composeText: (value: string) => string;
}

/**
 * A `Select` over options the server names; "Tất cả" and those options are its children. A value of
 * the address with no option, not read yet or not offered, is shown as such: a select would fall back
 * to "Tất cả" over a list it narrows. Without options there is nothing to choose, except to let go of
 * that value; the field then stays enabled, for a disabled one would lose the keyboard focus.
 */
export const OptionFilter = ({
  value,
  offered,
  isReading,
  composeText,
  children,
  ...props
}: IOptionFilterProps) => {
  const { t } = useTranslation('common');
  const [hasHeldValue, setHasHeldValue] = useState(value !== '');
  if (value !== '' && !hasHeldValue) setHasHeldValue(true);
  const isUnnamed = value !== '' && !offered?.includes(value);

  return (
    <Select {...props} disabled={!offered && !hasHeldValue} value={value}>
      {children}
      {isUnnamed ? (
        <SelectOption value={value}>
          {composeText(t(isReading ? 'loading' : 'unnamed'))}
        </SelectOption>
      ) : null}
    </Select>
  );
};
