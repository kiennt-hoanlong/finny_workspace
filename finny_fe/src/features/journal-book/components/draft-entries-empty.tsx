import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import { BookEmptyState } from './book-empty-state';

interface IDraftEntriesEmptyProps {
  year: number;
  /** The search or a page past the last one hides entries that may exist. */
  isNarrowed: boolean;
  onClearFilters: () => void;
}

/**
 * The tab without an entry. The design draws neither case: both are built from the empty state of
 * the journal (Figma 1475:261440, 1475:262038).
 */
export const DraftEntriesEmpty = ({
  year,
  isNarrowed,
  onClearFilters,
}: IDraftEntriesEmptyProps) => {
  const { t } = useTranslation('journalBook');

  if (isNarrowed) {
    return (
      <BookEmptyState
        description={t('journal.empty.noMatch')}
        icon="search"
        title={t('drafts.empty.noMatchTitle')}
        action={
          <Button onClick={onClearFilters} variant="outline">
            {t('journal.empty.clearFilters')}
          </Button>
        }
      />
    );
  }
  return (
    <BookEmptyState
      description={t('drafts.empty.description', { year })}
      icon="document"
      title={t('drafts.empty.title')}
    />
  );
};
