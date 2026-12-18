import { useTranslation } from 'react-i18next';

import { EntryLinesTable } from '@/features/journal-book';

import { CorrectionCard } from '../correction-card';

import type { IJournalEntryLine } from '@finny/shared';

/** The lines of the reversal (QT-21 c): debit and credit swap, the rest is kept as it is. */
const toReversalLines = (lines: readonly IJournalEntryLine[]): IJournalEntryLine[] =>
  lines.map((line) => ({ ...line, debit: line.credit, credit: line.debit }));

/**
 * Card "Các dòng của bút toán đảo" (Figma 738:43414): read only, in the table of the page of an
 * entry (D11).
 */
export const ReversalLinesCard = ({ lines }: { lines: readonly IJournalEntryLine[] }) => {
  const { t } = useTranslation('journalAmend');
  return (
    <CorrectionCard aside={t('reverse.linesNote')} title={t('reverse.linesTitle')}>
      <EntryLinesTable lines={toReversalLines(lines)} />
    </CorrectionCard>
  );
};
