import { cn } from '../../utils';
import { SelectField } from './select-field';
import { getSelectOptions } from './select-options';
import styles from './select.module.css';

import type { TSelectFieldProps } from './select-field';
import type { ISelectOptionData } from './select-options';

type TMultiSelectProps = TSelectFieldProps & {
  /** The options chosen. One that no option has is not shown, and the next choice drops it. */
  value: readonly string[];
  /** Told the options chosen each time one is added or taken out, in the order of the list. */
  onValueChange: (value: string[]) => void;
  /** Shown while no option is chosen, e.g. "Chọn nhóm". */
  placeholder?: string;
  /** Said by the field in place of the names of the options chosen, e.g. "12/2026 – 02/2027". */
  summary?: string;
};

/**
 * A Select that takes several choices: the same SelectOption children and the same list, which
 * stays open while options are added and taken out. The field names every option chosen, on as many
 * lines as that takes, unless `summary` says it shorter. The other props and `ref` go to the field.
 */
export const MultiSelect = ({
  value,
  onValueChange,
  placeholder,
  summary,
  className,
  children,
  ...props
}: TMultiSelectProps) => {
  const options = getSelectOptions(children);
  const isChosen = (option: ISelectOptionData): boolean => value.includes(option.value);
  const chosenLabels = options.filter(isChosen).map((option) => option.label);

  const toggle = (toggled: string) => {
    const next = options.filter((option) => isChosen(option) !== (option.value === toggled));
    onValueChange(next.map((option) => option.value));
  };

  return (
    <div className={cn(styles.multiple, className)}>
      <SelectField
        {...props}
        isMultiple
        className={styles.growing}
        isSelected={(index) => options[index] !== undefined && isChosen(options[index])}
        onChoose={toggle}
        options={options}
        startIndex={options.findIndex(isChosen)}
      >
        <span className={cn(styles.chosen, chosenLabels.length === 0 && styles.placeholder)}>
          {chosenLabels.length === 0 ? placeholder : (summary ?? chosenLabels.join(', '))}
        </span>
      </SelectField>
    </div>
  );
};
