import { useTranslation } from 'react-i18next';

import { Callout, formatVnNumber } from '@mindra-ui';

import { EntryMarkList } from './entry-mark-list';

import type { IJournalEntryDetail } from '@finny/shared';

/**
 * At the top of a draft made of a catch-up file, on its page and over its form: how much the file
 * left out of it. What is about a line is said under the line, what is about the entry here.
 */
export const EntryMarksNotice = ({ entry }: { entry: IJournalEntryDetail }) => {
  const { t } = useTranslation('entryImport');
  const marks = entry.entryImport?.marks ?? [];
  if (marks.length === 0) return null;
  const ofEntry = marks.filter(({ lineId }) => lineId === null);

  return (
    <Callout
      tone="warning"
      title={t('entryMarks.title', {
        count: marks.length,
        total: formatVnNumber(marks.length, 0),
      })}
    >
      {ofEntry.length > 0 ? <EntryMarkList marks={ofEntry} /> : null}
    </Callout>
  );
};
