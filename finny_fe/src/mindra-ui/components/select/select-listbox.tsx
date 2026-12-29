import { CheckIcon } from '../../icons';
import { cn } from '../../utils';
import styles from './select.module.css';

import type { Ref } from 'react';

import type { ISelectOptionData } from './select-options';

interface ISelectListboxProps {
  ref: Ref<HTMLDivElement>;
  id: string;
  /** Name of the field, which names the list too. */
  label?: string;
  options: ISelectOptionData[];
  /** Several options can be selected. */
  isMultiple?: boolean;
  isSelected: (index: number) => boolean;
  activeIndex: number;
  getOptionId: (index: number) => string;
  onActivate: (index: number) => void;
  onChoose: (index: number) => void;
}

/** The open list of a Select (Figma "Menu / Số dòng" look); the focus stays on the field. */
export const SelectListbox = ({
  ref,
  id,
  label,
  options,
  isMultiple = false,
  isSelected,
  activeIndex,
  getOptionId,
  onActivate,
  onChoose,
}: ISelectListboxProps) => (
  <div
    ref={ref}
    aria-label={label}
    aria-multiselectable={isMultiple || undefined}
    className={styles.listbox}
    id={id}
    role="listbox"
  >
    {options.map((option, index) => (
      <div
        // Two options may share a value, as in a native select.
        // eslint-disable-next-line react/no-array-index-key
        key={index}
        aria-disabled={option.isDisabled || undefined}
        aria-selected={isSelected(index)}
        className={cn(styles.option, index === activeIndex && styles.active)}
        id={getOptionId(index)}
        onPointerMove={() => onActivate(index)}
        role="option"
        tabIndex={-1}
        // Choose on mouse down so the field keeps the focus.
        onMouseDown={(event) => {
          event.preventDefault();
          onChoose(index);
        }}
      >
        <span className={styles.label}>{option.label}</span>
        {isSelected(index) ? <CheckIcon /> : null}
      </div>
    ))}
  </div>
);
