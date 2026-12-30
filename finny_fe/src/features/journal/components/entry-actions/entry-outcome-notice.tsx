import { EJournalEntryStatus, EJournalNoticeCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import { PayHolderLink } from '../pay-holder-link';
import styles from './entry-actions.module.css';
import { getJournalNoticeTexts, isToldOnPage } from './post-outcome';
import { useEntryOutcome } from './use-entry-outcome';
import { useRefusedTexts } from './use-refused-texts';

import type { IJournalEntryDetail } from '@finny/shared';

import type { IEntryOutcome } from '../entry-form/entry-outcome';

interface IEntryNoticeProps {
  entry: IJournalEntryDetail;
}

interface IRefusedNoticeProps extends IEntryNoticeProps {
  outcome: IEntryOutcome;
}

/** Figma 739:94500 to 1475:233209: why "Ghi sổ" was refused, all of it at once. */
const RefusedNotice = ({ entry, outcome }: IRefusedNoticeProps) => {
  const { t } = useTranslation('journal');
  const describeRefused = useRefusedTexts();
  const { title, texts } = describeRefused(entry, outcome);
  const link = <PayHolderLink isInNotice issues={outcome.postResult?.issues ?? []} />;

  if (texts.length === 1) {
    return (
      <Callout title={title} tone="destructive">
        <p>{texts[0]}</p>
        {link}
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
      {link}
    </Callout>
  );
};

/**
 * The note under the title of an entry that was just posted or refused (UC 4.4), from the
 * `location.state` the form or "Ghi sổ" opened the page with. A posting that leaves the entry
 * "Thiếu tệp" (Figma 736:291821, 739:59752), until it has its file, or its number on another entry
 * too is said here in green, as is one whose answer never came; any other one only in a toast
 * (D12). Nothing when the page was opened another way.
 */
export const EntryOutcomeNotice = ({ entry }: IEntryNoticeProps) => {
  const { t } = useTranslation('journal');
  const outcome = useEntryOutcome(entry);
  if (!outcome?.postResult) return null;
  if (!outcome.postResult.posted) return <RefusedNotice entry={entry} outcome={outcome} />;

  const isFileMissing = entry.missingAttachmentReasons.length > 0;
  const notices = outcome.notices.filter(
    ({ code }) => isFileMissing || code !== EJournalNoticeCode.MissingAttachment,
  );
  // Still the draft until the page reads the entry again; no news once cancelled or reversed.
  const isPosted = entry.status === EJournalEntryStatus.Posted;
  if (!isPosted || !(outcome.isAnswerLost || isToldOnPage(notices))) return null;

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
