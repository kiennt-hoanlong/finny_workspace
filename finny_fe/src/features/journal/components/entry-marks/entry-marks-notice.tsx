import { useTranslation } from 'react-i18next';

import { Callout, formatVnNumber } from '@mindra-ui';

import { EntryMarkList } from './entry-mark-list';

import type { IJournalEntryDetail } from '@finny/shared';

const isOfEntry = ({ lineId }: { lineId: string | null }): boolean => lineId === null;

/**
 * At the top of a draft made of a catch-up file, on its page and over its form: how much is left to
 * complete before it can be posted, as many places as the page of its import counts of it. What is
 * about a line is said under the line, what is about the entry here.
 */
export const EntryMarksNotice = ({ entry }: { entry: IJournalEntryDetail }) => {
  const { t } = useTranslation('entryImport');
  const { marks = [], issues = [], openCount = 0 } = entry.entryImport ?? {};
  if (openCount === 0) return null;

  return (
    <Callout
      title={t('entryMarks.title', { count: openCount, total: formatVnNumber(openCount, 0) })}
      tone="warning"
    >
      <EntryMarkList issues={issues.filter(isOfEntry)} lines={[]} marks={marks.filter(isOfEntry)} />
    </Callout>
  );
};
