import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { Callout } from '@mindra-ui';

import { countOf } from '../format';
import { composePostedText } from '../posted-text';

import type { IEntryPostOutcome } from '../types';

interface IEntryPostNoticeProps {
  outcome: IEntryPostOutcome;
  /** Those left now: drafts posted one by one since are out of it. */
  draftCount: number;
}

/**
 * What "Ghi sổ lần nhập" has just left behind (UC 4.17, 5a), under the title of the import: amber
 * with the numbers given when some drafts were posted (Figma 1680:310882), red when none was.
 */
export const EntryPostNotice = ({ outcome, draftCount }: IEntryPostNoticeProps) => {
  const { t } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  if (outcome.posting === null) {
    return (
      <Callout title={t('action.post.none')} tone="destructive">
        {t('action.post.noneHint')}
      </Callout>
    );
  }
  const { title, numbers } = composePostedText(t, outcome.posting, company);
  return (
    <Callout title={t('action.post.doneWithNumbers', { done: title, numbers })} tone="warning">
      {draftCount === 1 ? t('action.post.leftOne') : t('action.post.leftMany', countOf(draftCount))}
    </Callout>
  );
};
