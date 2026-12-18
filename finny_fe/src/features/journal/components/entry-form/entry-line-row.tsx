import { useTranslation } from 'react-i18next';

import {
  ChevronDownIcon,
  ChevronUpIcon,
  cn,
  GridCell,
  GridNumberEditCell,
  GridRow,
  Tooltip,
} from '@mindra-ui';

import styles from './entry-lines.module.css';
import { AccountCell, CatalogCell, DueDateCell, EmployeeCell, PartnerCell } from './line-cells';

import type { TEntryLineFormValues } from '../../form-schemas';
import type { ILineUsage } from './line-usage';
import type { TEntryLinesApi } from './use-entry-lines';
import type { ILineCatalogs } from './use-line-catalogs';

interface IEntryLineRowProps {
  index: number;
  line: TEntryLineFormValues;
  /** The boxes the account of the row uses: the others take nothing. */
  usage: ILineUsage;
  catalogs: ILineCatalogs;
  lines: TEntryLinesApi;
  /** "Tài khoản đối ứng", as the server works it out. */
  contraAccountText: string;
  isInvalid: boolean;
  isDetailOpen: boolean;
  onToggleDetail: () => void;
}

/** One row of the table of design 4.2 (Figma 736:290155), "Từng dòng". */
export const EntryLineRow = ({
  index,
  line,
  usage,
  catalogs,
  lines,
  contraAccountText,
  isInvalid,
  isDetailOpen,
  onToggleDetail,
}: IEntryLineRowProps) => {
  const { t } = useTranslation('journal');
  const lineNo = index + 1;
  /** "Tài khoản dòng 2": the cells of a column are told apart by their row. */
  const name = (column: string): string => t('entryForm.lines.cellOfLine', { column, lineNo });
  const DetailIcon = isDetailOpen ? ChevronUpIcon : ChevronDownIcon;
  // UC 4.2 bước 4: with two rows left the button is dimmed and says why.
  const removeButton = (
    <button
      aria-disabled={!lines.canRemove}
      aria-label={t('entryForm.lines.removeLine', { lineNo })}
      className={styles.action}
      onClick={() => lines.remove(index)}
      type="button"
    >
      {t('entryForm.lines.remove')}
    </button>
  );

  return (
    <GridRow className={cn(isInvalid && styles.invalid)}>
      <GridCell>{lineNo}</GridCell>
      <AccountCell
        label={name(t('entryForm.lines.account'))}
        onChange={(account) => lines.changeAccount(index, account)}
        value={line.account}
      />
      <GridNumberEditCell
        label={name(t('entryForm.lines.debit'))}
        onCommit={(debit) => lines.change(index, { debit })}
        value={line.debit}
      />
      <GridNumberEditCell
        label={name(t('entryForm.lines.credit'))}
        onCommit={(credit) => lines.change(index, { credit })}
        value={line.credit}
      />
      {usage.partner ? (
        <PartnerCell
          label={name(t('entryForm.lines.partner'))}
          onChange={(partner) => lines.changePartner(index, partner)}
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
          value={line.department}
        />
      ) : (
        <GridCell>{line.department?.name}</GridCell>
      )}
      {usage.expenseItem ? (
        <CatalogCell
          label={name(t('entryForm.lines.expenseItem'))}
          onChange={(expenseItem) => lines.change(index, { expenseItem })}
          options={catalogs.expenseItems}
          value={line.expenseItem}
        />
      ) : (
        <GridCell>{line.expenseItem?.name}</GridCell>
      )}
      {usage.employee ? (
        <EmployeeCell
          label={name(t('entryForm.lines.employee'))}
          onChange={(employee) => lines.change(index, { employee })}
          value={line.employee}
        />
      ) : (
        <GridCell>{line.employee?.name}</GridCell>
      )}
      {usage.fundSource ? (
        <CatalogCell
          label={name(t('entryForm.lines.fundSource'))}
          onChange={(fundSource) => lines.change(index, { fundSource })}
          options={catalogs.fundSources}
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
        <GridCell />
      )}
      <GridCell>{contraAccountText}</GridCell>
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
        {lines.canRemove ? (
          removeButton
        ) : (
          <Tooltip content={t('entryForm.lines.minLines')}>{removeButton}</Tooltip>
        )}
        <button
          aria-expanded={isDetailOpen}
          aria-label={t('entryForm.lines.detailOfLine', { lineNo })}
          className={styles.action}
          onClick={onToggleDetail}
          type="button"
        >
          <DetailIcon />
        </button>
      </GridCell>
    </GridRow>
  );
};
