import { useTranslation } from 'react-i18next';

import { DataGrid, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { DiscrepancyRows } from './discrepancy-rows';
import styles from './reconciliation.module.css';

import type { IDiscrepancySubject } from '@finny/shared';

import type { IDiscrepancyColumn } from './discrepancy-rows';

/** The headers of whose balance it is, then of its pairs (bước 7). `true`: a column of amounts. */
const COLUMNS = [
  ['period', false],
  ['account', false],
  ['party', false],
  ['mismatchedFields', false],
  ['pair', false],
  ['stored', true],
  ['recomputed', true],
  ['difference', true],
] as const;

interface IDiscrepancyGridProps<TLine extends IDiscrepancySubject> {
  /** Name of the table. */
  label: string;
  lines: readonly TLine[];
  getId: (line: TLine) => string;
  /** The columns after the pairs: each says one thing about the whole line. */
  columns: readonly IDiscrepancyColumn<TLine>[];
  /** The figures of the pairs that differ are red. */
  marksMismatch?: boolean;
  selectedId?: string;
  /** Given where a line is chosen for the card "Xử lý chênh lệch". */
  onSelect?: (id: string) => void;
}

/**
 * The table of discrepancy lines (Figma 3424:639299): three rows to a line, one for each pair of
 * QT-56 a, the first of them with whose balance it is and which of its pairs differ.
 */
export const DiscrepancyGrid = <TLine extends IDiscrepancySubject>({
  label,
  lines,
  getId,
  columns,
  marksMismatch = false,
  selectedId,
  onSelect,
}: IDiscrepancyGridProps<TLine>) => {
  const { t } = useTranslation('reconciliation');

  return (
    <div className={styles.scroll}>
      <DataGrid aria-label={label}>
        <GridHead>
          <GridRow>
            {COLUMNS.map(([column, isAmount]) => (
              <GridHeaderCell key={column} type={isAmount ? 'number' : 'text'}>
                {t(`lines.column.${column}`)}
              </GridHeaderCell>
            ))}
            {columns.map(({ name }) => (
              <GridHeaderCell key={name}>{t(`lines.column.${name}`)}</GridHeaderCell>
            ))}
          </GridRow>
        </GridHead>
        {lines.map((line) => (
          <DiscrepancyRows
            key={getId(line)}
            columns={columns}
            isSelected={onSelect ? getId(line) === selectedId : undefined}
            line={line}
            marksMismatch={marksMismatch}
            onSelect={onSelect ? () => onSelect(getId(line)) : undefined}
          />
        ))}
      </DataGrid>
    </div>
  );
};
