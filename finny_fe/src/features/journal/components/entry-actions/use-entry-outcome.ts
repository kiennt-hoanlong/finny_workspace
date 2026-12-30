import { EApiErrorCode, EJournalEntryStatus } from '@finny/shared';
import { useLocation } from 'react-router';

import { OUTDATED_ENTRY_CODES } from '../../entry-change-text';
import { PAGE_LOAD } from '../entry-form/entry-outcome';
import { isEntryOutcomeState } from './post-outcome';

import type { IJournalEntryDetail } from '@finny/shared';

import type { IEntryOutcome } from '../entry-form/entry-outcome';

/**
 * What the save or the posting that opened the page of an entry found, from its `location.state`.
 * The browser keeps that state over F5 and Back, so a refusal is left out once it is over: the entry
 * was posted or saved again since the page showed the version it is about. One that asks to load
 * the page again, as the entry has changed or as the answer never came, is over once the page was.
 * An entry found posted after such an answer was posted all the same.
 */
export const useEntryOutcome = ({
  status,
  version,
}: Pick<IJournalEntryDetail, 'status' | 'version'>): IEntryOutcome | null => {
  const { state } = useLocation();
  if (!isEntryOutcomeState(state)) return null;
  const { entryOutcome } = state;
  const { postResult, foundOn, isAnswerLost = false } = entryOutcome;
  if (postResult?.posted !== false) return entryOutcome;

  const { code } = postResult;
  const isSameLoad = foundOn?.pageLoad === PAGE_LOAD;
  if (isAnswerLost && isSameLoad && status === EJournalEntryStatus.Posted) {
    return { ...entryOutcome, postResult: { posted: true, code: null, issues: [] } };
  }
  const isDraft = status === EJournalEntryStatus.Draft;
  const isOfChange = code !== null && OUTDATED_ENTRY_CODES.includes(code);
  const isStanding = isOfChange
    ? isSameLoad && (isDraft || code === EApiErrorCode.JournalEntryNotDraft)
    : isDraft && foundOn?.version === version && (isSameLoad || !isAnswerLost);
  return isStanding ? entryOutcome : null;
};
