import { useRef } from 'react';

import { ChevronDownIcon } from '../../icons';
import { cn } from '../../utils';
import { Menu } from '../menu';
import styles from './data-grid.module.css';

import type { ReactNode } from 'react';

interface IGridActionsCellProps {
  /** Visible label of the button, e.g. "Xem". */
  label: string;
  /**
   * Name of the button and its menu; starts with the visible label and names the row, e.g.
   * "Xem PC00125", so each row's button is told apart.
   */
  menuLabel: string;
  /** MenuItem / MenuSeparator elements, e.g. Figma "Menu / Hành động dòng". */
  children: ReactNode;
  className?: string;
}

/**
 * Figma "Grid Cell" Type=Actions: a "Xem ▾" button opening the row actions menu, lined up
 * with the right edge of the cell. The cell turns accent while the menu is open.
 */
export const GridActionsCell = ({
  label,
  menuLabel,
  children,
  className,
}: IGridActionsCellProps) => {
  const cellRef = useRef<HTMLTableCellElement>(null);
  return (
    <td ref={cellRef} className={cn(styles.cell, styles.actions, className)}>
      <Menu
        align="end"
        anchorRef={cellRef}
        trigger={
          <button aria-label={menuLabel} className={styles.actionsTrigger} type="button">
            {label}
            <ChevronDownIcon />
          </button>
        }
      >
        {children}
      </Menu>
    </td>
  );
};
