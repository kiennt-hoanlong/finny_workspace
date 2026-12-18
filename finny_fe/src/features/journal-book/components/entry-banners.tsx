import { EJournalEntryAction, EJournalEntryRelation, EJournalEntryStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { Callout } from '@mindra-ui';

import type { IEntrySlotProps } from './entry-detail-slots';

/** Figma 1475:218960: a cancelled entry is off the books, and keeps its numbers. */
const CancelledBanner = ({ entry }: IEntrySlotProps) => {
  const { t } = useTranslation('journalBook');
  const { entryNumber, documentNumber, cancelledBy, cancelledAt } = entry;
  const who =
    cancelledBy && cancelledAt
      ? t('entry.banner.cancelledBy', {
          name: cancelledBy.name,
          at: formatVnDateTime(new Date(cancelledAt)),
        })
      : null;
  const numbers = [entryNumber, documentNumber].filter((number) => number !== null);
  const kept =
    numbers.length === 2 ? t('entry.banner.numbersKept', { entryNumber, documentNumber }) : null;
  const keptOne =
    numbers.length === 1 ? t('entry.banner.numberKept', { number: numbers[0] }) : null;

  return (
    <Callout title={t('entry.banner.cancelledTitle')} tone="info">
      {[who, kept ?? keptOne].filter(Boolean).join(' ')}
    </Callout>
  );
};

/** Figma 1475:219270: a reversed entry names its reversal, and what "Lập lại" will copy. */
const ReversedBanner = ({ entry }: IEntrySlotProps) => {
  const { t } = useTranslation('journalBook');
  const reversal = entry.related.find((item) => item.relation === EJournalEntryRelation.Reversal);
  const noNumber = t('entry.noEntryNumber');
  const title = t('entry.banner.reversedTitle', {
    number: entry.entryNumber ?? noNumber,
    reversal: reversal?.entryNumber ?? noNumber,
  });

  return (
    <Callout title={title} tone="info">
      {entry.allowedActions.includes(EJournalEntryAction.Redo) ? t('entry.banner.redo') : null}
    </Callout>
  );
};

/** The note under the company line of a cancelled or a reversed entry; nothing for the others. */
export const EntryBanners = ({ entry }: IEntrySlotProps) => {
  if (entry.status === EJournalEntryStatus.Cancelled) return <CancelledBanner entry={entry} />;
  if (entry.status === EJournalEntryStatus.Reversed) return <ReversedBanner entry={entry} />;
  return null;
};
