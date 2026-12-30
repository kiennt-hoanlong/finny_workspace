import { JOURNAL_AMOUNT_MAX_DIGITS, JOURNAL_LINE_DESCRIPTION_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, GridCell, GridNumberEditCell, GridRow, GridTextEditCell } from '@mindra-ui';

import styles from './entry-lines.module.css';
import { AccountCell, CatalogCell, DueDateCell, EmployeeCell } from './line-cells';
import { ACCOUNT_OF_SIDE, getRowSideOf } from './line-usage';
import { NotDeductibleTag } from './not-deductible-tag';
import { DetailToggle, RemoveRowAction } from './row-actions';
import { useRefProblems } from './use-ref-problems';

import type { IAccountView } from '@finny/shared';

import type { TEntryPairFormValues } from '../../form-schemas';
import type { ILineUsage, TPairSide } from './line-usage';
import type { TEntryPairsApi } from './use-entry-pairs';
import type { ILineCatalogs } from './use-line-catalogs';

interface IEntryPairRowProps {
  index: number;
  pair: TEntryPairFormValues;
  /** The boxes the account of each side uses. */
  debitUsage: ILineUsage;
  creditUsage: ILineUsage;
  catalogs: ILineCatalogs;
  pairs: TEntryPairsApi;
  onAccountChange: (side: TPairSide, account: IAccountView) => void;
  isInvalid: boolean;
  isDetailOpen: boolean;
  onToggleDetail: () => void;
}

/**
 * One row of "Cặp Nợ Có" (Figma 739:93758): the two accounts, one amount, the description, and the
 * employee, fund source and due date of the side that uses them. A pair has no copy (D9). What is
 * said of the expense item of a side stands at its account: the item itself is in the details.
 */
export const EntryPairRow = ({
  index,
  pair,
  debitUsage,
  creditUsage,
  catalogs,
  pairs,
  onAccountChange,
  isInvalid,
  isDetailOpen,
  onToggleDetail,
}: IEntryPairRowProps) => {
  const { t } = useTranslation('journal');
  const lineNo = index + 1;
  const name = (column: string): string => t('entryForm.lines.cellOfLine', { column, lineNo });
  const employeeSide = getRowSideOf('employee', debitUsage, creditUsage);
  const fundSourceSide = getRowSideOf('fundSource', debitUsage, creditUsage);
  const dueDateSide = getRowSideOf('dueDate', debitUsage, creditUsage);
  const getProblem = {
    debit: useRefProblems(pair.debit, debitUsage),
    credit: useRefProblems(pair.credit, creditUsage),
  };

  const getTag = (side: TPairSide) =>
    catalogs.isNotDeductible(pair[side]) ? <NotDeductibleTag /> : null;

  return (
    <GridRow className={cn(isInvalid && styles.invalid)}>
      <GridCell>{lineNo}</GridCell>
      <AccountCell
        label={name(t('entryForm.pairs.debitAccount'))}
        onChange={(account) => onAccountChange('debit', account)}
        problem={getProblem.debit('account')}
        tag={getTag('debit')}
        value={pair.debitAccount}
      />
      <AccountCell
        label={name(t('entryForm.pairs.creditAccount'))}
        onChange={(account) => onAccountChange('credit', account)}
        problem={getProblem.credit('account')}
        tag={getTag('credit')}
        value={pair.creditAccount}
      />
      <GridNumberEditCell
        label={name(t('entryForm.pairs.amount'))}
        maxDigits={JOURNAL_AMOUNT_MAX_DIGITS}
        onCommit={(amount) => pairs.change(index, { amount })}
        value={pair.amount}
      />
      <GridTextEditCell
        label={name(t('entryForm.general.description'))}
        onCommit={(description) => pairs.change(index, { description })}
        value={pair.description}
        limit={{
          maxLength: JOURNAL_LINE_DESCRIPTION_MAX_LENGTH,
          cutNote: t('common:input.cut', {
            field: t('entryForm.lines.lineDescription'),
            max: JOURNAL_LINE_DESCRIPTION_MAX_LENGTH,
          }),
        }}
      />
      {employeeSide ? (
        <EmployeeCell
          label={name(t('entryForm.lines.employee'))}
          onChange={(employee) => pairs.changeSide(index, employeeSide, { employee })}
          problem={getProblem[employeeSide]('employee')}
          value={pair[employeeSide].employee}
        />
      ) : (
        <GridCell />
      )}
      {fundSourceSide ? (
        <CatalogCell
          label={name(t('entryForm.lines.fundSource'))}
          onChange={(fundSource) => pairs.changeSide(index, fundSourceSide, { fundSource })}
          options={catalogs.getFundSources(pair[ACCOUNT_OF_SIDE[fundSourceSide]]?.code ?? '')}
          problem={getProblem[fundSourceSide]('fundSource')}
          value={pair[fundSourceSide].fundSource}
        />
      ) : (
        <GridCell />
      )}
      {dueDateSide ? (
        <DueDateCell
          label={name(t('entryForm.lines.dueDate'))}
          onChange={(dueDate) => pairs.changeSide(index, dueDateSide, { dueDate })}
          value={pair[dueDateSide].dueDate}
        />
      ) : (
        <GridCell />
      )}
      {/* A pair names its other account itself: the column stays empty, as drawn. */}
      <GridCell />
      <GridCell className={styles.actions}>
        <RemoveRowAction
          canRemove={pairs.canRemove}
          lineNo={lineNo}
          onRemove={() => pairs.remove(index)}
        />
        <DetailToggle isOpen={isDetailOpen} lineNo={lineNo} onToggle={onToggleDetail} />
      </GridCell>
    </GridRow>
  );
};
