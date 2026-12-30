import { ACCOUNTING_CURRENCY, sumDong } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatForeignAmount, formatRate } from '@/features/journal';
import { formatVnNumber } from '@mindra-ui';

import { formatBookAmount } from '../format';
import { BookPrintTable } from './book-print-table';

import type { IJournalEntryDetail, IJournalEntryLine } from '@finny/shared';

import type { IPrintColumn, IPrintRow } from './book-print-table';

const joinParts = (parts: readonly (string | null | undefined)[]): string =>
  parts.filter(Boolean).join(' · ');

/**
 * The lines of "Phiếu kế toán" and their row "Tổng" (Figma 3424:601886, 3424:604307). An entry in a
 * foreign currency has the three columns its page adds (UC 4.7 bước 9), which no design draws.
 */
export const EntryPrintTable = ({ entry }: { entry: IJournalEntryDetail }) => {
  const { t } = useTranslation(['journalBook', 'journal']);
  const foreignColumns: IPrintColumn[] =
    entry.currencyCode === ACCOUNTING_CURRENCY
      ? []
      : [
          { label: t('journal:entryForm.foreign.foreignAmount'), type: 'figure' },
          { label: t('journal:entryForm.foreign.rateType'), type: 'short' },
          { label: t('journal:entryForm.foreign.rate'), type: 'figure' },
        ];
  const columns: IPrintColumn[] = [
    { label: t('entry.lines.column.account'), type: 'whole' },
    { label: t('print.entry.lineDescription'), type: 'text' },
    { label: t('print.entry.party'), type: 'text' },
    ...foreignColumns,
    { label: t('journal:side.DEBIT'), type: 'figure' },
    { label: t('journal:side.CREDIT'), type: 'figure' },
  ];

  // A line without a text of its own has that of the entry, as in the books. The design then names
  // whose cost it is, or which money moved.
  const describe = (line: IJournalEntryLine): string =>
    line.payrollMasked
      ? t('journal.maskedDescription')
      : joinParts([
          line.description ?? entry.description,
          line.department?.name,
          line.fundSource?.name,
        ]);
  const nameParty = ({ payrollMasked, partner, employee }: IJournalEntryLine): string =>
    payrollMasked
      ? t('entry.lines.maskedEmployee')
      : joinParts([partner, employee].map((party) => party && `${party.code} ${party.name}`));
  const toForeignCells = (line: IJournalEntryLine): (string | null)[] => [
    line.foreignAmount && formatForeignAmount(line.foreignAmount),
    line.rateType && t(`journal:entryForm.foreign.rateTypes.${line.rateType}`),
    line.lineExchangeRate && formatRate(line.lineExchangeRate),
  ];
  const toRow = (line: IJournalEntryLine): IPrintRow => ({
    id: line.id,
    cells: [
      line.account.code,
      describe(line),
      nameParty(line),
      ...(foreignColumns.length > 0 ? toForeignCells(line) : []),
      formatBookAmount(line.debit),
      formatBookAmount(line.credit),
    ],
  });
  const total: IPrintRow = {
    id: 'total',
    cells: [
      '',
      t('entry.lines.total'),
      '',
      ...foreignColumns.map(() => ''),
      formatVnNumber(sumDong(entry.lines.map(({ debit }) => debit)), 0),
      formatVnNumber(sumDong(entry.lines.map(({ credit }) => credit)), 0),
    ],
  };

  return <BookPrintTable columns={columns} rows={[...entry.lines.map(toRow), total]} />;
};
