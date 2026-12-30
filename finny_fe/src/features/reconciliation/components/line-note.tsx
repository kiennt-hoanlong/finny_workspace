import styles from './reconciliation.module.css';
import { useLineLabels } from './use-line-labels';

import type { IBalanceDiscrepancy } from '@finny/shared';

/**
 * "Ghi chú xử lý" of a line in its table (Figma 3424:639317): the first rows of it. The card under
 * the table has the whole note of the line chosen.
 */
export const LineNote = ({ line }: { line: IBalanceDiscrepancy }) => {
  const note = useLineLabels().getNote(line);

  return note ? (
    <span className={styles.lineNote} title={note}>
      {note}
    </span>
  ) : null;
};
