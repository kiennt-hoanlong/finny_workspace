import { Fragment } from 'react';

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
  /** Header of the column between the code and the name; no such column without it. */
  detailLabel?: string;
  /** Shown instead of the rows: loading text, or the empty text. */
  status: ReactNode;
  getOptionId: (index: number) => string;
  onActivate: (index: number) => void;
  onSelect: (option: ILookupOption) => void;
}

/**
 * Figma "Lookup Menu": Mã | Tên header, the highlighted row in accent. A lookup with `detailLabel`
 * adds a column between the two, such as the SWIFT code of a bank. Options of a `group` come under
 * a heading with its label.
 */
export const LookupMenu = ({
  ref,
  listboxId,
  options,
  activeIndex,
  selectedValue,
  codeLabel,
  nameLabel,
  detailLabel,
  status,
  getOptionId,
  onActivate,
  onSelect,
}: ILookupMenuProps) => {
  const hasDetail = detailLabel !== undefined;
  const rowClassName = cn(styles.row, hasDetail && styles.withDetail);

  return (
    <div ref={ref} className={styles.popup}>
      <div aria-hidden="true" className={cn(rowClassName, styles.header)}>
        <span>{codeLabel}</span>
        {hasDetail ? <span>{detailLabel}</span> : null}
        <span>{nameLabel}</span>
      </div>
      <ul className={styles.listbox} id={listboxId} role="listbox">
        {options.map((option, index) => (
          <Fragment key={option.value}>
            {option.group && option.group !== options[index - 1]?.group ? (
              <li className={styles.group} role="presentation">
                {option.group}
              </li>
            ) : null}
            <li
              aria-selected={option.value === selectedValue}
              className={cn(rowClassName, styles.option, index === activeIndex && styles.active)}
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
              {hasDetail ? <span className={styles.detail}>{option.detail}</span> : null}
              <span className={styles.name}>{option.name}</span>
            </li>
          </Fragment>
        ))}
      </ul>
      {status ? (
        <div className={styles.status} role="status">
          {status}
        </div>
      ) : null}
    </div>
  );
};
