import { GridCell, GridRow } from '@mindra-ui';

import { EntryMarkList } from './entry-mark-list';
import styles from './entry-marks.module.css';

import type { TJournalEntryImportMark } from '@finny/shared';

interface IEntryMarksRowProps {
  /** Those of the line above. */
  marks: readonly TJournalEntryImportMark[];
  /** Every column of the table. */
  span: number;
}

/** Under a line of "Các dòng Nợ Có": what the file it came from left out. Nothing without a mark. */
export const EntryMarksRow = ({ marks, span }: IEntryMarksRowProps) =>
  marks.length === 0 ? null : (
    <GridRow>
      <GridCell className={styles.row} colSpan={span}>
        <EntryMarkList marks={marks} />
      </GridCell>
    </GridRow>
  );
