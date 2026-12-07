import { cn } from '../../utils';
import styles from './lookup.module.css';

import type { ReactNode, Ref } from 'react';

import type { ILookupOption } from './lookup-view';

interface ILookupMenuProps {
  /** The panel, positioned next to the field by useAnchoredPosition. */
  ref: Ref<HTMLDivElement>;
  listboxId: string;
  options: ILookupOption[];
  activeIndex: number;
  selectedValue: string | null;
  codeLabel: string;
  nameLabel: string;
  /** Shown instead of the rows: loading text, or the empty text. */
  status: ReactNode;
  getOptionId: (index: number) => string;
  onActivate: (index: number) => void;
  onSelect: (option: ILookupOption) => void;
}

/** Figma "Lookup Menu": Mã | Tên header, the highlighted row in accent. */
export const LookupMenu = ({
  ref,
  listboxId,
  options,
  activeIndex,
  selectedValue,
  codeLabel,
  nameLabel,
  status,
  getOptionId,
  onActivate,
  onSelect,
}: ILookupMenuProps) => (
  <div ref={ref} className={styles.popup}>
    <div aria-hidden="true" className={cn(styles.row, styles.header)}>
      <span>{codeLabel}</span>
      <span>{nameLabel}</span>
    </div>
    <ul className={styles.listbox} id={listboxId} role="listbox">
      {options.map((option, index) => (
        <li
          key={option.value}
          aria-selected={option.value === selectedValue}
          className={cn(styles.row, styles.option, index === activeIndex && styles.active)}
          id={getOptionId(index)}
          onMouseEnter={() => onActivate(index)}
          role="option"
          tabIndex={-1}
          // Select on mouse down so the field keeps the focus.
          onMouseDown={(event) => {
            event.preventDefault();
            onSelect(option);
          }}
        >
          <span className={styles.code}>{option.code}</span>
          <span className={styles.name}>{option.name}</span>
        </li>
      ))}
    </ul>
    {status ? (
      <div className={styles.status} role="status">
        {status}
      </div>
    ) : null}
  </div>
);
