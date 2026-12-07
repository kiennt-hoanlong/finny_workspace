import { ChevronDownIcon, ChevronRightIcon, LockIcon } from '../../icons';
import { cn } from '../../utils';
import { Tooltip } from '../tooltip';
import styles from './data-grid.module.css';

import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';

/** Types of the Figma "Tree Cell" component set. */
export type TTreeNodeKind = 'expanded' | 'collapsed' | 'leaf';

interface IGridTreeCellProps {
  /** Depth of the node, 0 for the root; each level indents by one step. */
  level: number;
  kind: TTreeNodeKind;
  /** Name of the expand / collapse button, e.g. "Tài khoản 1121". */
  toggleLabel: string;
  onToggle?: () => void;
  /** Not usable at this legal entity (lock icon with a tooltip). */
  isLocked?: boolean;
  lockLabel?: string;
  children: ReactNode;
}

/**
 * Figma "Tree Cell": number column of tree grids (chart of accounts, cost items).
 * Branches open and close with a click, ArrowRight and ArrowLeft.
 */
export const GridTreeCell = ({
  level,
  kind,
  toggleLabel,
  onToggle,
  isLocked = false,
  lockLabel = '',
  children,
}: IGridTreeCellProps) => {
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const opens = event.key === 'ArrowRight' && kind === 'collapsed';
    const closes = event.key === 'ArrowLeft' && kind === 'expanded';
    if (!opens && !closes) return;
    event.preventDefault();
    onToggle?.();
  };

  return (
    <td className={cn(styles.cell, styles.treeCell)}>
      <span className={styles.treeNode} style={{ '--tree-level': level } as CSSProperties}>
        {kind === 'leaf' ? (
          <span className={styles.treeToggleSpace} />
        ) : (
          <button
            aria-expanded={kind === 'expanded'}
            aria-label={toggleLabel}
            className={styles.treeToggle}
            onClick={onToggle}
            onKeyDown={handleKeyDown}
            type="button"
          >
            {kind === 'expanded' ? <ChevronDownIcon /> : <ChevronRightIcon />}
          </button>
        )}
        <span className={cn(styles.treeValue, kind !== 'leaf' && styles.treeBranch)}>
          {children}
        </span>
        {isLocked ? (
          <Tooltip content={lockLabel}>
            <span aria-label={lockLabel} className={styles.treeLock} role="img">
              <LockIcon />
            </span>
          </Tooltip>
        ) : null}
      </span>
    </td>
  );
};
