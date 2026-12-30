import { GridCell, GridRow } from '@mindra-ui';

import { EntryMarkList } from './entry-mark-list';
import styles from './entry-marks.module.css';

import type { TEntryGaps } from './entry-marks-context';

interface IEntryMarksRowProps {
  /** Of the line above, or of the two of the pair. */
  gaps: TEntryGaps;
  /** Every column of the table. */
  span: number;
}

/** Under a line of "Các dòng Nợ Có": what the file it came from left out. Nothing without a gap. */
export const EntryMarksRow = ({ gaps, span }: IEntryMarksRowProps) =>
  gaps.marks.length + gaps.issues.length === 0 ? null : (
    <GridRow>
      <GridCell className={styles.row} colSpan={span}>
        <EntryMarkList {...gaps} />
      </GridCell>
    </GridRow>
  );
