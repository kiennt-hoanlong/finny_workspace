import { cn } from '../../utils';
import { Checkbox } from '../checkbox';
import styles from './data-grid.module.css';

import type { ComponentProps } from 'react';

/** Types of the Figma "Grid Cell" component set. Number and total are right aligned. */
export type TGridCellType =
  'text' | 'number' | 'link' | 'status' | 'checkbox' | 'actions' | 'total';

/** Types of the Figma "Grid Header Cell" component set. */
export type TGridHeaderCellType = 'text' | 'number' | 'checkbox';

/**
 * Data grid built on a native table. The header sticks to the top of the page while
 * scrolling; nothing clips the popups of the cells (Lookup menus).
 */
export const DataGrid = ({ className, ...props }: ComponentProps<'table'>) => (
  <div className={cn(styles.frame, className)}>
    <table className={styles.table} {...props} />
  </div>
);

export const GridHead = (props: ComponentProps<'thead'>) => <thead {...props} />;

export const GridBody = (props: ComponentProps<'tbody'>) => <tbody {...props} />;

/** Holds the total row. */
export const GridFoot = (props: ComponentProps<'tfoot'>) => <tfoot {...props} />;

type TGridRowProps = ComponentProps<'tr'> & {
  /** Selectable rows announce their state; leave undefined for header and total rows. */
  isSelected?: boolean;
};

export const GridRow = ({ className, isSelected, ...props }: TGridRowProps) => (
  <tr
    aria-selected={isSelected}
    className={cn(styles.row, isSelected && styles.selected, className)}
    {...props}
  />
);

type TGridHeaderCellProps = ComponentProps<'th'> & { type?: TGridHeaderCellType };

export const GridHeaderCell = ({ className, type = 'text', ...props }: TGridHeaderCellProps) => (
  <th className={cn(styles.headerCell, styles[type], className)} scope="col" {...props} />
);

type TGridCellProps = ComponentProps<'td'> & { type?: TGridCellType };

export const GridCell = ({ className, type = 'text', ...props }: TGridCellProps) => (
  <td className={cn(styles.cell, styles[type], className)} {...props} />
);

interface IGridCheckboxCellProps {
  checked: boolean;
  /** Name of the checkbox, e.g. "Chọn PC00125". */
  label: string;
  onChange: () => void;
  /** The row cannot be selected for now, e.g. while it is being worked on. */
  disabled?: boolean;
}

interface IGridCheckboxHeaderCellProps extends IGridCheckboxCellProps {
  /** Some rows selected. */
  indeterminate?: boolean;
}

/** Header checkbox that selects every row; indeterminate when only some are selected. */
export const GridCheckboxHeaderCell = ({
  checked,
  label,
  onChange,
  indeterminate,
  disabled,
}: IGridCheckboxHeaderCellProps) => (
  <th className={cn(styles.headerCell, styles.checkbox)} scope="col">
    <Checkbox
      aria-label={label}
      checked={checked}
      disabled={disabled}
      indeterminate={indeterminate}
      onChange={onChange}
    />
  </th>
);

export const GridCheckboxCell = ({
  checked,
  label,
  onChange,
  disabled,
}: IGridCheckboxCellProps) => (
  <td className={cn(styles.cell, styles.checkbox)}>
    <Checkbox aria-label={label} checked={checked} disabled={disabled} onChange={onChange} />
  </td>
);
