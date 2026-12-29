import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { Callout } from '@mindra-ui';

import styles from './entry-actions.module.css';
import { getJournalNoticeTexts, isEntryOutcomeState, isToldOnPage } from './post-outcome';
import { useRefusedTexts } from './use-refused-texts';

import type { IJournalEntryDetail, IJournalPostResult } from '@finny/shared';

interface IEntryNoticeProps {
  entry: IJournalEntryDetail;
}

interface IRefusedNoticeProps extends IEntryNoticeProps {
  result: IJournalPostResult;
  failure: string | null;
}

/** Figma 739:94500 to 1475:233209: why "Ghi sổ" was refused, all of it at once. */
const RefusedNotice = ({ entry, result, failure }: IRefusedNoticeProps) => {
  const { t } = useTranslation('journal');
  const texts = useRefusedTexts(entry, result, failure);

  if (result.code === EApiErrorCode.JournalEntryNotDraft) {
    return (
      <Callout title={t('entryActions.outcome.notDraftTitle')} tone="destructive">
        {t('entryActions.outcome.notDraft')}
      </Callout>
    );
  }
  if (texts.length === 1) {
    return (
      <Callout title={t('entryActions.outcome.refusedTitle')} tone="destructive">
        {texts[0]}
      </Callout>
    );
  }
  return (
    <Callout title={t('entryActions.outcome.refusedListTitle')} tone="destructive">
      <ul className={styles.issues}>
        {texts.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </Callout>
  );
};

/**
 * The note under the title of an entry that was just posted or refused (UC 4.4), from the
 * `location.state` the form or "Ghi sổ" opened the page with. A posting that leaves the entry
 * "Thiếu tệp" (Figma 736:291821, 739:59752) or its number on another entry too is said here in
 * green; any other one only in a toast (D12). Nothing when the page was opened another way.
 */
export const EntryOutcomeNotice = ({ entry }: IEntryNoticeProps) => {
  const { t } = useTranslation('journal');
  const { state } = useLocation();
  if (!isEntryOutcomeState(state)) return null;
  const { postResult, notices, failure = null } = state.entryOutcome;
  if (postResult === null) return null;
  if (!postResult.posted) {
    return <RefusedNotice entry={entry} failure={failure} result={postResult} />;
  }
  // Until the page reads the entry again it is still the draft, which has no number to say.
  if (!isToldOnPage(notices) || entry.entryNumber === null) return null;

  return (
    <Callout
      title={t('entryActions.outcome.postedTitle', { entryNumber: entry.entryNumber })}
      tone="success"
    >
      {getJournalNoticeTexts(t, notices).map((text) => (
        <p key={text}>{text}</p>
      ))}
    </Callout>
  );
};
