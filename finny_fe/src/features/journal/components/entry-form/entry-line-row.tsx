import { JOURNAL_AMOUNT_MAX_DIGITS } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, GridCell, GridNumberEditCell, GridRow } from '@mindra-ui';

import styles from './entry-lines.module.css';
import { AccountCell, CatalogCell, PartnerCell } from './line-cells';
import { LineActionsCell, LineTailCells } from './line-row-parts';
import { isProjectCost } from './line-usage';
import { NotDeductibleTag } from './not-deductible-tag';
import { useRefProblems } from './use-ref-problems';

import type { IAccountView, ICodedRef } from '@finny/shared';

import type { TEntryLineFormValues } from '../../form-schemas';
import type { ILineUsage } from './line-usage';
import type { TEntryLinesApi } from './use-entry-lines';
import type { ILineCatalogs } from './use-line-catalogs';
import type { IPartnerBox } from './use-line-partners';

interface IEntryLineRowProps {
  index: number;
  line: TEntryLineFormValues;
  /** The boxes the account of the row uses: the others take nothing. */
  usage: ILineUsage;
  catalogs: ILineCatalogs;
  lines: TEntryLinesApi;
  onAccountChange: (account: IAccountView) => void;
  partnerBox: IPartnerBox;
  /** "Tài khoản đối ứng", as the server works it out. */
  contraAccountText: string;
  isInvalid: boolean;
  isDetailOpen: boolean;
  onToggleDetail: () => void;
  /** "Chi phí cho dự án" was chosen: the project is in the detail of the row. */
  onProjectCost: () => void;
}

/** One row of the table of design 4.2 (Figma 736:290155), "Từng dòng". */
export const EntryLineRow = ({
  index,
  line,
  usage,
  catalogs,
  lines,
  onAccountChange,
  partnerBox,
  contraAccountText,
  isInvalid,
  isDetailOpen,
  onToggleDetail,
  onProjectCost,
}: IEntryLineRowProps) => {
  const { t } = useTranslation('journal');
  const getProblem = useRefProblems(line, usage);
  const lineNo = index + 1;
  const changeExpenseItem = (expenseItem: ICodedRef | null): void => {
    lines.change(index, { expenseItem });
    if (isProjectCost(expenseItem)) onProjectCost();
  };
  /** "Tài khoản dòng 2": the cells of a column are told apart by their row. */
  const name = (column: string): string => t('entryForm.lines.cellOfLine', { column, lineNo });
  return (
    <GridRow className={cn(isInvalid && styles.invalid)}>
      <GridCell>{lineNo}</GridCell>
      <AccountCell
        label={name(t('entryForm.lines.account'))}
        onChange={onAccountChange}
        problem={getProblem('account')}
        value={line.account}
      />
      <GridNumberEditCell
        label={name(t('entryForm.lines.debit'))}
        maxDigits={JOURNAL_AMOUNT_MAX_DIGITS}
        onCommit={(debit) => lines.change(index, { debit })}
        value={line.debit}
      />
      <GridNumberEditCell
        label={name(t('entryForm.lines.credit'))}
        maxDigits={JOURNAL_AMOUNT_MAX_DIGITS}
        onCommit={(credit) => lines.change(index, { credit })}
        value={line.credit}
      />
      {usage.partner ? (
        <PartnerCell
          box={partnerBox}
          label={name(t('entryForm.lines.partner'))}
          problem={getProblem('partner')}
          value={line.partner}
        />
      ) : (
        <GridCell>{line.partner?.code}</GridCell>
      )}
      {usage.department ? (
        <CatalogCell
          label={name(t('entryForm.lines.department'))}
          onChange={(department) => lines.change(index, { department })}
          options={catalogs.departments}
          problem={getProblem('department')}
          value={line.department}
        />
      ) : (
        <GridCell>{line.department?.name}</GridCell>
      )}
      {usage.expenseItem ? (
        <CatalogCell
          label={name(t('entryForm.lines.expenseItem'))}
          onChange={changeExpenseItem}
          options={catalogs.expenseItems}
          problem={getProblem('expenseItem')}
          tag={catalogs.isNotDeductible(line) ? <NotDeductibleTag /> : null}
          value={line.expenseItem}
        />
      ) : (
        <GridCell>{line.expenseItem?.name}</GridCell>
      )}
      <LineTailCells catalogs={catalogs} index={index} line={line} lines={lines} usage={usage} />
      <GridCell>{contraAccountText}</GridCell>
      <LineActionsCell
        index={index}
        isDetailOpen={isDetailOpen}
        lines={lines}
        onToggleDetail={onToggleDetail}
      />
    </GridRow>
  );
};
