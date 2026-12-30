import { ACCOUNTING_CURRENCY, EBooksVersion, EJournalEntryStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { findReversalInForce } from '@/features/journal';
import { formatVnDateTime } from '@/lib';
import { formatIsoAsVnDate } from '@mindra-ui';

import { useJournalEntryPrint } from '../use-book-prints';
import { BookPrintButton } from './book-print-button';
import { BookPrintSheet } from './book-print-sheet';
import styles from './book-print-sheet.module.css';
import { EntryPrintTable } from './entry-print-table';

import type { IJournalEntryDetail, IJournalEntryPrint } from '@finny/shared';
import type { TFunction } from 'i18next';

const { Draft, Reversed, Cancelled } = EJournalEntryStatus;

const isForeign = ({ currencyCode }: IJournalEntryDetail): boolean =>
  currencyCode !== ACCOUNTING_CURRENCY;

/** Who signs an entry, from left to right (Figma 3424:601886). */
const SIGNERS = ['preparer', 'chiefAccountant'] as const;

const formatMoment = (at: string | null): string | null => at && formatVnDateTime(new Date(at));

const joinParts = (parts: readonly (string | null | undefined)[]): string =>
  parts.filter(Boolean).join(' · ');

/** What an entry that is not simply posted says of itself. */
const getStatusText = (entry: IJournalEntryDetail, t: TFunction<'journalBook'>): string | null => {
  if (entry.status === Draft) return t('print.entry.statusValue.draft');
  if (entry.status === Cancelled) return t('print.entry.statusValue.cancelled');
  if (entry.status !== Reversed) return null;
  const reversal = findReversalInForce(entry)?.entryNumber ?? t('entry.noEntryNumber');
  return t('print.entry.statusValue.reversed', { reversal });
};

/**
 * "Thông tin chung" as the paper writes it: one line for each, but for a person and their moment. An
 * entry edited in the MISA version stays on the books there when its original is cancelled (UC 4.20):
 * the paper then says so of "Version gốc", as its page does.
 */
const getFacts = (
  entry: IJournalEntryDetail,
  version: EBooksVersion,
  t: TFunction<'journalBook'>,
): string[] => {
  const say = (label: string, value: string | null | undefined): string =>
    t('print.entry.fact', { label, value: value ?? t('print.entry.none') });
  const isOriginalCancelled = version === EBooksVersion.Misa && entry.status === Cancelled;
  const statusText = isOriginalCancelled ? null : getStatusText(entry, t);

  return [
    entry.entryNumber ? say(t('journal.column.entryNumber'), entry.entryNumber) : null,
    say(t('entry.info.postingDate'), formatIsoAsVnDate(entry.postingDate)),
    say(t('journal.column.description'), entry.description),
    statusText ? say(t('print.entry.status'), statusText) : null,
    isForeign(entry) ? say(t('entry.info.currency'), entry.currencyCode) : null,
    joinParts([
      say(t('entry.info.createdBy'), entry.createdBy.name),
      say(t('entry.info.updatedBy'), entry.updatedBy?.name),
    ]),
    entry.postedBy
      ? joinParts([
          say(t('entry.info.postedBy'), entry.postedBy.name),
          say(t('entry.info.postedAt'), formatMoment(entry.postedAt)),
        ])
      : null,
    joinParts([
      isOriginalCancelled ? say(t('version.value.ORIGINAL'), t('status.CANCELLED')) : null,
      entry.cancelledBy ? say(t('entry.info.cancelledBy'), entry.cancelledBy.name) : null,
      entry.cancelledBy ? say(t('entry.info.cancelledAt'), formatMoment(entry.cancelledAt)) : null,
    ]),
    entry.cancelReason ? say(t('entry.info.cancelReason'), entry.cancelReason) : null,
  ].filter((fact): fact is string => Boolean(fact));
};

/** "Số PKT-2027-00001 (số dự kiến) · Ngày 12/01/2027": what the document has of the two. */
const getScope = (
  { documentNumber, expectedDocumentNumber, documentDate }: IJournalEntryDetail,
  version: EBooksVersion,
  t: TFunction<'journalBook'>,
): string => {
  const expected =
    expectedDocumentNumber && t('entry.info.expectedNumber', { number: expectedDocumentNumber });
  const number = documentNumber ?? expected;
  return joinParts([
    number && t('print.entry.number', { number }),
    documentDate && t('print.entry.day', { day: formatIsoAsVnDate(documentDate) }),
    // The original goes without a name, as the design draws it.
    version === EBooksVersion.Misa ? t(`version.value.${version}`) : null,
  ]);
};

interface IEntryPrintSheetProps {
  print: IJournalEntryPrint;
  version: EBooksVersion;
  onDone: () => void;
}

/**
 * "Phiếu kế toán" on paper (Figma 3424:601886, 3424:604307). A draft and a cancelled entry say at the
 * top that they are not on the books; the design draws the first of the two. What the MISA version
 * holds is on its books.
 */
const EntryPrintSheet = ({ print, version, onDone }: IEntryPrintSheetProps) => {
  const { t } = useTranslation('journalBook');
  const { entry } = print;
  const stamps: Partial<Record<EJournalEntryStatus, string>> = {
    [Draft]: t('print.entry.draft'),
    [Cancelled]: t('print.entry.cancelled'),
  };

  return (
    <BookPrintSheet
      head={print}
      mark={t('print.entry.mark')}
      onDone={onDone}
      orientation={isForeign(entry) ? 'landscape' : 'portrait'}
      scope={getScope(entry, version, t)}
      signers={SIGNERS}
      stamp={version === EBooksVersion.Misa ? undefined : stamps[entry.status]}
      title={t('print.entry.title')}
    >
      <div className={styles.facts}>
        {getFacts(entry, version, t).map((fact) => (
          <p key={fact}>{fact}</p>
        ))}
      </div>
      <EntryPrintTable entry={entry} />
    </BookPrintSheet>
  );
};

interface IEntryPrintButtonProps {
  entryId: string;
  /** The version of the books the page shows, the original when left out: it is what is printed. */
  version?: EBooksVersion;
}

/**
 * "In phiếu kế toán" of an entry, whatever its status (UC 4.2 bước 10, UC 4.7 bước 9), for View of
 * FIN-13: the entry as it is saved when the button is pressed.
 */
export const EntryPrintButton = ({
  entryId,
  version = EBooksVersion.Original,
}: IEntryPrintButtonProps) => {
  const { t } = useTranslation('journalBook');
  const { start, isPending, ready, finish } = useJournalEntryPrint();

  return (
    <>
      <BookPrintButton
        isPending={isPending}
        label={t('print.entry.open')}
        onPrint={() => start({ id: entryId, version })}
      />
      {ready ? (
        <EntryPrintSheet onDone={finish} print={ready.print} version={ready.input.version} />
      ) : null}
    </>
  );
};
