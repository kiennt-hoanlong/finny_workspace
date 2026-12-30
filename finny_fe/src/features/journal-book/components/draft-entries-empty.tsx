import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import { BookEmptyState } from './book-empty-state';

interface IDraftEntriesEmptyProps {
  year: number;
  /** The search, a filter or a page past the last one hides entries that may exist. */
  isNarrowed: boolean;
  onClearFilters: () => void;
}

/**
 * The tab without an entry: none of the fiscal year, or none the filters keep (UC 4.7, 10a). The
 * design draws neither: both are built from the empty state of the journal (Figma 1475:261440,
 * 1475:262038).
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
        icon="search"
        title={t('common:list.noMatch')}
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
