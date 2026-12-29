import { EJournalEntryRelation, EJournalEntryStatus } from '@finny/shared';

import type { IJournalEntryDetail, IRelatedJournalEntry } from '@finny/shared';

type TTiedEntry = Pick<IJournalEntryDetail, 'related'>;

/** The entry a reversal turns around. */
export const findOriginalEntry = ({ related }: TTiedEntry): IRelatedJournalEntry | undefined =>
  related.find(({ relation }) => relation === EJournalEntryRelation.Original);

/** The reversal that turns an entry around: `related` also holds those cancelled since. */
export const findReversalInForce = ({ related }: TTiedEntry): IRelatedJournalEntry | undefined =>
  related.find(
    ({ relation, status }) =>
      relation === EJournalEntryRelation.Reversal && status !== EJournalEntryStatus.Cancelled,
  );
