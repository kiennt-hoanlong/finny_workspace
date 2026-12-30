import styles from './reconciliation.module.css';

import type { IBalanceDiscrepancy } from '@finny/shared';

/**
 * "Ghi chú xử lý" of a line in its table (Figma 3424:639317): the first rows of it. The card under
 * the table has the whole note of the line chosen.
 */
export const LineNote = ({ note }: Pick<IBalanceDiscrepancy, 'note'>) =>
  note ? (
    <span className={styles.lineNote} title={note}>
      {note}
    </span>
  ) : null;
