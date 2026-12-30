import { EPostingSuggestionKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnDate } from '@/lib';
import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { EntryCard } from './entry-card';
import styles from './entry-lines.module.css';
import { getSuggestedPairs } from './posting-suggestion';
import { usePostingSuggestions } from './use-posting-suggestions';

import type { TPostingSuggestion } from '@finny/shared';

import type { TEntryFormValues } from '../../form-schemas';
import type { TEntryFormApi, TEntryLinesApi } from './use-entry-lines';
import type { TEntryPairsApi } from './use-entry-pairs';
import type { TLinePartnersApi } from './use-line-partners';

/** The accounts of one column, each once, apart by commas (D14). */
const joinCodes = (codes: string[]): string => [...new Set(codes)].join(', ');

const getKey = (suggestion: TPostingSuggestion): string =>
  suggestion.kind === EPostingSuggestionKind.History
    ? `${suggestion.debitAccount.id}-${suggestion.creditAccount.id}`
    : suggestion.template.id;

interface IPostingSuggestionsCardProps {
  form: TEntryFormApi;
  values: TEntryFormValues;
  lines: TEntryLinesApi;
  pairs: TEntryPairsApi;
  partners: TLinePartnersApi;
}

/**
 * "Gợi ý định khoản" of design 4.3 (Figma 736:290999), between the general information and the
 * rows. Nothing is shown while there is nothing to suggest (UC 4.3 2a).
 */
export const PostingSuggestionsCard = ({
  form,
  values,
  lines,
  pairs,
  partners,
}: IPostingSuggestionsCardProps) => {
  const { t } = useTranslation('journal');
  const { suggestions, apply } = usePostingSuggestions({ form, values, lines, pairs, partners });
  if (suggestions.length === 0) return null;

  return (
    <EntryCard
      title={t('entryForm.suggestions.title')}
      aside={
        <p className={cn(styles.notes, 'mindra-text-xs-regular')}>
          {t('entryForm.suggestions.hint')}
        </p>
      }
    >
      <div className={styles.table}>
        <DataGrid aria-label={t('entryForm.suggestions.title')}>
          <GridHead>
            <GridRow>
              <GridHeaderCell>{t('entryForm.suggestions.source')}</GridHeaderCell>
              <GridHeaderCell>{t('entryForm.pairs.debitAccount')}</GridHeaderCell>
              <GridHeaderCell>{t('entryForm.pairs.creditAccount')}</GridHeaderCell>
              <GridHeaderCell type="number">{t('entryForm.suggestions.useCount')}</GridHeaderCell>
              <GridHeaderCell>{t('entryForm.suggestions.lastUsedAt')}</GridHeaderCell>
              <GridHeaderCell aria-label={t('entryForm.lines.actions')} />
            </GridRow>
          </GridHead>
          <GridBody>
            {suggestions.map((suggestion, index) => {
              const suggested = getSuggestedPairs(suggestion);
              const isHistory = suggestion.kind === EPostingSuggestionKind.History;
              const source = isHistory
                ? t('entryForm.suggestions.fromHistory')
                : t('entryForm.suggestions.fromTemplate', { name: suggestion.template.name });
              return (
                <GridRow key={getKey(suggestion)}>
                  <GridCell>{source}</GridCell>
                  <GridCell>
                    {joinCodes(suggested.map(({ debitAccount }) => debitAccount.code))}
                  </GridCell>
                  <GridCell>
                    {joinCodes(suggested.map(({ creditAccount }) => creditAccount.code))}
                  </GridCell>
                  <GridCell type="number">{isHistory ? suggestion.useCount : null}</GridCell>
                  <GridCell>
                    {isHistory ? formatVnDate(new Date(suggestion.lastUsedAt)) : null}
                  </GridCell>
                  <GridCell className={styles.actions}>
                    <button
                      aria-label={t('entryForm.suggestions.applyOne', { index: index + 1, source })}
                      className={styles.action}
                      onClick={() => apply(suggestion)}
                      type="button"
                    >
                      {t('entryForm.suggestions.apply')}
                    </button>
                  </GridCell>
                </GridRow>
              );
            })}
          </GridBody>
        </DataGrid>
      </div>
    </EntryCard>
  );
};
