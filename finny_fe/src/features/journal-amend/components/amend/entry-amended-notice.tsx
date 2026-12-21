import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { getJournalNoticeTexts } from '@/features/journal';
import { Callout } from '@mindra-ui';

import { showOnScreen } from '../show-on-screen';

import type { IEntryOutcomeState } from '@/features/journal';

const isEntryOutcomeState = (state: unknown): state is IEntryOutcomeState =>
  typeof state === 'object' && state !== null && 'entryOutcome' in state;

/**
 * The note on the page of an entry just amended when the change cost a line the cash flow split
 * someone had chosen for it (chốt 6a A7, M-10), from the `location.state` "Lưu" opened the page
 * with. What a posting found is said by `EntryOutcomeNotice` of UF-1.
 */
export const EntryAmendedNotice = () => {
  const { t } = useTranslation('journalAmend');
  const { t: tJournal } = useTranslation('journal');
  const { state } = useLocation();
  if (!isEntryOutcomeState(state) || state.entryOutcome.postResult !== null) return null;
  const texts = getJournalNoticeTexts(tJournal, state.entryOutcome.notices);
  if (texts.length === 0) return null;

  return (
    <Callout ref={showOnScreen} title={t('amend.cashFlowResetTitle')} tone="warning">
      {texts.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </Callout>
  );
};
