import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

import { useCancelledEntriesPrint } from '../use-book-prints';
import { useDraftEntriesParams } from '../use-draft-entries-params';
import { useFiscalYears } from '../use-fiscal-years';
import { BookPrintButton } from './book-print-button';
import { BookPrintSheet } from './book-print-sheet';
import { BookPrintTable } from './book-print-table';

import type { ICancelledEntryPrintRow } from '@finny/shared';

import type { IPrintColumn } from './book-print-table';

/** The nine columns of Figma 1827:349973, the entries in the order the server gave them. */
const CancelledPrintTable = ({ entries }: { entries: ICancelledEntryPrintRow[] }) => {
  const { t } = useTranslation('journalBook');
  const columns: IPrintColumn[] = [
    { label: t('journal.column.entryNumber'), type: 'whole' },
    { label: t('journal.column.postingDate'), type: 'whole' },
    { label: t('entry.info.documentType'), type: 'short' },
    { label: t('journal.column.documentNumber'), type: 'short' },
    { label: t('journal.column.description'), type: 'text' },
    { label: t('print.cancelled.total'), type: 'figure' },
    { label: t('drafts.column.cancelledBy'), type: 'short' },
    { label: t('drafts.column.cancelledAt'), type: 'whole' },
    { label: t('drafts.column.cancelReason'), type: 'text' },
  ];

  return (
    <BookPrintTable
      columns={columns}
      rows={entries.map((entry) => ({
        id: entry.id,
        cells: [
          entry.entryNumber,
          formatIsoAsVnDate(entry.postingDate),
          entry.documentTypeName,
          entry.documentNumber,
          entry.description ?? t('journal.maskedDescription'),
          formatVnNumber(entry.totalAmount, 0),
          entry.cancelledBy?.name ?? null,
          entry.cancelledAt ? formatVnDateTime(new Date(entry.cancelledAt)) : null,
          entry.cancelReason,
        ],
      }))}
    />
  );
};

/**
 * "In" of the tab "Bút toán nháp và đã hủy" (UC 4.7 bước 10; Figma 1827:349973), for View of FIN-13:
 * the cancelled entries of the fiscal year on screen, whatever the search box, "Kỳ" and "Trạng thái".
 */
export const CancelledEntriesPrintButton = () => {
  const { t } = useTranslation('journalBook');
  const [{ year }] = useDraftEntriesParams();
  const { currentYear } = useFiscalYears();
  const { start, isPending, ready, finish } = useCancelledEntriesPrint();
  const title = t('print.cancelled.title');

  return (
    <>
      <BookPrintButton
        isPending={isPending}
        onPrint={() => start({ fiscalYear: year ?? currentYear })}
      />
      {ready ? (
        <BookPrintSheet
          head={ready.print}
          mark={title}
          onDone={finish}
          orientation="landscape"
          title={title}
          scope={t('print.cancelled.scope', {
            year: ready.print.fiscalYear,
            total: formatVnNumber(ready.print.entries.length, 0),
          })}
        >
          <CancelledPrintTable entries={ready.print.entries} />
        </BookPrintSheet>
      ) : null}
    </>
  );
};
