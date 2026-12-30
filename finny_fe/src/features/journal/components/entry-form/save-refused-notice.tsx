import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import { readJournalIssues } from '../../issues';
import { PayHolderLink } from '../pay-holder-link';
import { showOnScreen } from './show-on-screen';

interface ISaveRefusedNoticeProps {
  /** The one thing wrong, or that what is marked is; `null` while nothing was refused. */
  text: string | null;
  error: unknown;
}

/** "Chưa lưu được bút toán" of design 4.2, with the way to the entry that stands in the way. */
export const SaveRefusedNotice = ({ text, error }: ISaveRefusedNoticeProps) => {
  const { t } = useTranslation('journal');
  if (!text) return null;
  return (
    <Callout ref={showOnScreen} title={t('entryForm.saveFailed.title')} tone="destructive">
      <p>{text}</p>
      <PayHolderLink isInNotice issues={readJournalIssues(error)} />
    </Callout>
  );
};
