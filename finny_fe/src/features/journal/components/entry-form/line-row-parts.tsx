import { useTranslation } from 'react-i18next';

import { formatDayText, GridCell } from '@mindra-ui';

import styles from './entry-lines.module.css';
import { CatalogCell, DueDateCell, EmployeeCell } from './line-cells';
import { DetailToggle, RemoveRowAction } from './row-actions';
import { useRefProblems } from './use-ref-problems';

import type { ICodedRef } from '@finny/shared';

import type { TEntryLineFormValues } from '../../form-schemas';
import type { ILineUsage } from './line-usage';
import type { TEntryLinesApi } from './use-entry-lines';
import type { ILineCatalogs } from './use-line-catalogs';

interface ILineTailCellsProps {
  index: number;
  line: TEntryLineFormValues;
  usage: ILineUsage;
  catalogs: ILineCatalogs;
  lines: TEntryLinesApi;
  /** "Ghi sổ" reads the rate of the fund source again when it changes. */
  onFundSourceChange?: (fundSource: ICodedRef | null) => void;
}

/** "Nhân viên", "Nguồn tiền", "Hạn thanh toán" of a row, editable where the account asks. */
export const LineTailCells = ({
  index,
  line,
  usage,
  catalogs,
  lines,
  onFundSourceChange = (fundSource) => lines.change(index, { fundSource }),
}: ILineTailCellsProps) => {
  const { t } = useTranslation('journal');
  const getProblem = useRefProblems(line, usage);
  const name = (column: string): string =>
    t('entryForm.lines.cellOfLine', { column, lineNo: index + 1 });
  return (
    <>
      {usage.employee ? (
        <EmployeeCell
          label={name(t('entryForm.lines.employee'))}
          onChange={(employee) => lines.change(index, { employee })}
          problem={getProblem('employee')}
          value={line.employee}
        />
      ) : (
        <GridCell>{line.employee?.name}</GridCell>
      )}
      {usage.fundSource ? (
        <CatalogCell
          label={name(t('entryForm.lines.fundSource'))}
          onChange={onFundSourceChange}
          options={catalogs.getFundSources(line.account?.code ?? '')}
          problem={getProblem('fundSource')}
          value={line.fundSource}
        />
      ) : (
        <GridCell>{line.fundSource?.name}</GridCell>
      )}
      {usage.dueDate ? (
        <DueDateCell
          label={name(t('entryForm.lines.dueDate'))}
          onChange={(dueDate) => lines.change(index, { dueDate })}
          value={line.dueDate}
        />
      ) : (
        // That of a saved line whose account takes no line any more, as the other cells show theirs.
        <GridCell>{formatDayText(line.dueDate)}</GridCell>
      )}
    </>
  );
};

interface ILineActionsCellProps {
  index: number;
  lines: TEntryLinesApi;
  isDetailOpen: boolean;
  onToggleDetail: () => void;
}

/** "Sao chép · Xóa" and the arrow that opens the detail of the row. */
export const LineActionsCell = ({
  index,
  lines,
  isDetailOpen,
  onToggleDetail,
}: ILineActionsCellProps) => {
  const { t } = useTranslation('journal');
  const lineNo = index + 1;
  return (
    <GridCell className={styles.actions}>
      <button
        aria-label={t('entryForm.lines.copyLine', { lineNo })}
        className={styles.action}
        onClick={() => lines.copy(index)}
        type="button"
      >
        {t('entryForm.lines.copy')}
      </button>
      <span aria-hidden="true">·</span>
      <RemoveRowAction
        canRemove={lines.canRemove}
        lineNo={lineNo}
        onRemove={() => lines.remove(index)}
      />
      <DetailToggle isOpen={isDetailOpen} lineNo={lineNo} onToggle={onToggleDetail} />
    </GridCell>
  );
};
