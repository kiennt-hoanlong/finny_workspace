import { useTranslation } from 'react-i18next';

import { showOnScreen } from '@/features/journal';
import { formatBookAmount } from '@/features/journal-book';
import {
  cn,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
  sumBy,
} from '@mindra-ui';

import styles from './comparison.module.css';
import { isNumberDetail, useLineDetail } from './use-line-detail';

import type { IJournalEntryLine } from '@finny/shared';

import type { ILineDifferences } from '../compare';

interface IComparedLineRowProps extends Pick<ILineDifferences, 'details'> {
  line: IJournalEntryLine;
  isMarked: boolean;
  /** The line a trace came for: framed, since a tint says that the versions differ in it. */
  isTraced: boolean;
}

const ComparedLineRow = ({ line, details, isMarked, isTraced }: IComparedLineRowProps) => {
  const { t } = useTranslation('misaVersion');
  const { describe } = useLineDetail();
  return (
    <GridRow
      ref={isTraced ? showOnScreen : undefined}
      aria-current={isTraced ? 'true' : undefined}
      className={cn(isMarked && styles.marked, isTraced && styles.traced)}
    >
      <GridCell>
        {line.lineNo}
        {isMarked ? <span className={styles.srOnly}>{t('compare.marked')}</span> : null}
      </GridCell>
      <GridCell title={line.account.name}>{line.account.code}</GridCell>
      <GridCell type="number">{formatBookAmount(line.debit)}</GridCell>
      <GridCell type="number">{formatBookAmount(line.credit)}</GridCell>
      {details.map((detail) => {
        const { text, title } = describe(line, detail);
        return (
          <GridCell
            key={detail}
            className={styles.detail}
            title={title}
            type={isNumberDetail(detail) ? 'number' : 'text'}
          >
            {text}
          </GridCell>
        );
      })}
      <GridCell>{line.contraAccountText}</GridCell>
    </GridRow>
  );
};

interface IComparedLinesTableProps extends ILineDifferences {
  lines: readonly IJournalEntryLine[];
  tracedLineId?: string | null;
}

/**
 * The lines of one version of an entry (Figma 1680:304638): account, amounts and contra accounts,
 * then what the two versions differ in and nothing else, the lines that differ on a tint.
 */
export const ComparedLinesTable = ({
  lines,
  details,
  markedIds,
  tracedLineId,
}: IComparedLinesTableProps) => {
  const { t } = useTranslation('journalBook');
  const { nameColumn } = useLineDetail();
  const totalDebit = sumBy(lines, ({ debit }) => debit);
  const totalCredit = sumBy(lines, ({ credit }) => credit);

  return (
    <div className={styles.scroll}>
      <DataGrid>
        <GridHead>
          <GridRow>
            <GridHeaderCell className={styles.lineNo}>
              {t('entry.lines.column.lineNo')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.account}>
              {t('entry.lines.column.account')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.amount} type="number">
              {t('entry.lines.column.debit')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.amount} type="number">
              {t('entry.lines.column.credit')}
            </GridHeaderCell>
            {details.map((detail) => (
              <GridHeaderCell key={detail} type={isNumberDetail(detail) ? 'number' : 'text'}>
                {nameColumn(detail)}
              </GridHeaderCell>
            ))}
            <GridHeaderCell>{t('entry.lines.column.contraAccount')}</GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {lines.map((line) => (
            <ComparedLineRow
              key={line.id}
              details={details}
              isMarked={markedIds.has(line.id)}
              isTraced={line.id === tracedLineId}
              line={line}
            />
          ))}
        </GridBody>
        <GridFoot>
          <GridRow>
            <GridCell />
            <GridCell>{t('entry.lines.total')}</GridCell>
            <GridCell type="total">{formatVnNumber(totalDebit, 0)}</GridCell>
            <GridCell type="total">{formatVnNumber(totalCredit, 0)}</GridCell>
            <GridCell colSpan={details.length + 1} />
          </GridRow>
        </GridFoot>
      </DataGrid>
    </div>
  );
};
