import { EJournalEntryStatus } from '@finny/shared';
import { useLocation } from 'react-router';

import { OUTDATED_ENTRY_CODES } from '../../entry-change-text';
import { isEntryOutcomeState } from './post-outcome';

import type { IJournalEntryDetail } from '@finny/shared';

import type { IEntryOutcome } from '../entry-form/entry-outcome';

/**
 * What the save or the posting that opened the page of an entry found, from its `location.state`.
 * The browser keeps that state over F5 and Back, so a refusal is left out once it is over: the entry
 * was posted or saved again since the page showed the version it is about. One that asks to load
 * the page again, as the entry has changed, is over once the page was.
 */
export const useEntryOutcome = ({
  status,
  version,
}: Pick<IJournalEntryDetail, 'status' | 'version'>): IEntryOutcome | null => {
  const { state } = useLocation();
  if (!isEntryOutcomeState(state)) return null;
  const { entryOutcome } = state;
  const { postResult, foundOn } = entryOutcome;
  if (postResult?.posted !== false) return entryOutcome;

  const isOfChange = postResult.code !== null && OUTDATED_ENTRY_CODES.includes(postResult.code);
  const isStanding = isOfChange
    ? foundOn?.pageLoad === performance.timeOrigin
    : status === EJournalEntryStatus.Draft && foundOn?.version === version;
  return isStanding ? entryOutcome : null;
};
