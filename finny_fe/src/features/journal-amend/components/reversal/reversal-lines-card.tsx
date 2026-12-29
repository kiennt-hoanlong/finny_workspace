import { useTranslation } from 'react-i18next';

import { EntryLinesTable } from '@/features/journal-book';

import { CorrectionCard } from '../correction-card';

import type { IJournalEntryLine } from '@finny/shared';

/**
 * The lines of the reversal (QT-21 c): debit and credit swap, the rest is kept as it is. The debit
 * lines come first and the lines are numbered again, as the design draws them (Figma 738:43414).
 */
const toReversalLines = (lines: readonly IJournalEntryLine[]): IJournalEntryLine[] => {
  const swapped = lines.map((line) => ({ ...line, debit: line.credit, credit: line.debit }));
  const debitFirst = [
    ...swapped.filter((line) => line.debit > 0),
    ...swapped.filter((line) => line.debit <= 0),
  ];
  return debitFirst.map((line, index) => ({ ...line, lineNo: index + 1 }));
};

interface IReversalLinesCardProps {
  /** Of the original entry, and so the currency of both. */
  currencyCode: string;
  lines: readonly IJournalEntryLine[];
}

/**
 * Card "Các dòng của bút toán đảo" (Figma 738:43414): read only, in the table of the page of an
 * entry (D11).
 */
export const ReversalLinesCard = ({ currencyCode, lines }: IReversalLinesCardProps) => {
  const { t } = useTranslation('journalAmend');
  return (
    <CorrectionCard aside={t('reverse.linesNote')} title={t('reverse.linesTitle')}>
      <EntryLinesTable currencyCode={currencyCode} lines={toReversalLines(lines)} />
    </CorrectionCard>
  );
};
