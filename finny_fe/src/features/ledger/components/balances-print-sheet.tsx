import { EBooksVersion } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { BookPrintSheet, BookPrintTable, formatBookAmount } from '@/features/journal-book';
import { formatIsoAsVnDate } from '@mindra-ui';

import { BALANCE_COLUMNS } from '../balance-trace';

import type { IBalanceRowFigures, IBookPrintHead, ILedgerDayRange } from '@finny/shared';

import type { IPrintColumn } from '@/features/journal-book';

/** A row of a balance table on paper: what names it, then its six figures. */
export interface IBalancesPrintRow {
  id: string;
  names: readonly string[];
  figures: IBalanceRowFigures;
}

interface IBalancesPrintSheetProps {
  /** The head of the print, and whether a period of its table is open. */
  print: IBookPrintHead & { hasOpenPeriod: boolean };
  /** The table, by its name on screen. */
  mark: string;
  title: string;
  range: ILedgerDayRange;
  version: EBooksVersion | undefined;
  /** What else the table is under, after the version. */
  filters?: readonly string[];
  nameColumns: readonly IPrintColumn[];
  rows: readonly IBalancesPrintRow[];
  total: IBalanceRowFigures;
  onDone: () => void;
}

/**
 * A table of balances on paper (UC 4.8 bước 7). No design draws it: it has the head and the places to
 * sign of a book (UC 4.7 bước 7) and the columns of the screen, sideways for its six figures.
 */
export const BalancesPrintSheet = ({
  print,
  mark,
  title,
  range,
  version = EBooksVersion.Original,
  filters = [],
  nameColumns,
  rows,
  total,
  onDone,
}: IBalancesPrintSheetProps) => {
  const { t } = useTranslation(['ledger', 'journalBook']);
  const toCells = (names: readonly string[], figures: IBalanceRowFigures): string[] => [
    ...names,
    ...BALANCE_COLUMNS.map((column) => formatBookAmount(figures[column])),
  ];
  const totalNames = nameColumns.map((_, index) => (index === 0 ? t('total') : ''));

  return (
    <BookPrintSheet
      head={print}
      mark={mark}
      notice={print.hasOpenPeriod ? t('journalBook:print.journal.openPeriod') : undefined}
      onDone={onDone}
      orientation="landscape"
      title={title}
      scope={t('journalBook:print.journal.scope', {
        from: formatIsoAsVnDate(range.from),
        to: formatIsoAsVnDate(range.to),
        filters: [t(`journalBook:version.value.${version}`), ...filters].join(', '),
      })}
    >
      <BookPrintTable
        columns={[
          ...nameColumns,
          ...BALANCE_COLUMNS.map((column) => ({
            label: t(`column.${column}`),
            type: 'figure' as const,
          })),
        ]}
        rows={[
          ...rows.map(({ id, names, figures }) => ({ id, cells: toCells(names, figures) })),
          { id: 'total', cells: toCells(totalNames, total) },
        ]}
      />
    </BookPrintSheet>
  );
};
