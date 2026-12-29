import {
  EJournalEntryAction,
  EJournalEntryKind,
  EJournalEntryRelation,
  EJournalEntryStatus,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { formatVnDateTime } from '@/lib';
import { Callout } from '@mindra-ui';

import { useRelatedEntryLink } from './use-related-entry-link';

import type { IEntrySlotProps } from './entry-detail-slots';

interface IEntryBannersProps extends IEntrySlotProps {
  /** The link to the reversal stays in the MISA version. */
  isMisaVersion?: boolean;
}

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

/**
 * UC 4.7 9a (Figma 1475:219270): a reversed entry names its reversal, with the way to it, and what
 * "Lập lại" will copy.
 */
const ReversedBanner = ({ entry, isMisaVersion = false }: IEntryBannersProps) => {
  const { t } = useTranslation('journalBook');
  const getLink = useRelatedEntryLink(isMisaVersion);
  const reversal = entry.related.find((item) => item.relation === EJournalEntryRelation.Reversal);
  const title = t('entry.banner.reversedTitle', {
    reversal: reversal?.entryNumber ?? t('entry.noEntryNumber'),
  });

  return (
    <Callout title={title} tone="info">
      {entry.allowedActions.includes(EJournalEntryAction.Redo) ? (
        <p>{t('entry.banner.redo')}</p>
      ) : null}
      {reversal ? <Link {...getLink(reversal)}>{t('entry.banner.openReversal')}</Link> : null}
    </Callout>
  );
};

/** UC 4.7 9b: a reversal names the entry it turns around, and why. */
const ReversalBanner = ({ entry }: IEntrySlotProps) => {
  const { t } = useTranslation('journalBook');
  const original = entry.related.find((item) => item.relation === EJournalEntryRelation.Original);
  const number = original?.entryNumber ?? t('entry.noEntryNumber');
  return <Callout title={t('entry.banner.reversalOf', { original: number })} tone="info" />;
};

/** The note under the company line of an entry that was cancelled, reversed, or reverses another. */
export const EntryBanners = ({ entry, isMisaVersion }: IEntryBannersProps) => {
  if (entry.status === EJournalEntryStatus.Cancelled) return <CancelledBanner entry={entry} />;
  if (entry.status === EJournalEntryStatus.Reversed) {
    return <ReversedBanner entry={entry} isMisaVersion={isMisaVersion} />;
  }
  if (entry.kind === EJournalEntryKind.Reversal) return <ReversalBanner entry={entry} />;
  return null;
};
