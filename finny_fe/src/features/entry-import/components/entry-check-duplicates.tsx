import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { BookPager } from '@/features/journal';
import { Callout, cn } from '@mindra-ui';

import { countOf } from '../format';
import { composeDuplicateSentences } from '../sentences';
import { usePagedList } from '../use-paged-list';
import styles from './entry-check-duplicates.module.css';
import { EntryDuplicateChoice } from './entry-duplicate-choice';
import { EntrySectionCard } from './entry-section-card';

import type { IEntryImportDuplicate } from '@finny/shared';

import type { TEntryCheck } from '../use-entry-check';

interface IDuplicateSentencesProps {
  duplicate: IEntryImportDuplicate;
  /** The name of the working company. */
  company: string;
}

/** What the books have under the number already: an entry a sentence. */
const DuplicateSentences = ({ duplicate, company }: IDuplicateSentencesProps) => {
  const { t } = useTranslation('entryImport');

  return composeDuplicateSentences(duplicate, { t, company }).map((sentence) => (
    <p key={sentence} className={styles.sentence}>
      {sentence}
    </p>
  ));
};

interface IEntryCheckDuplicatesProps extends Pick<TEntryCheck, 'merges' | 'chooseMerge'> {
  /** Those with a draft that can take the rows in, by row of the file. */
  duplicates: readonly IEntryImportDuplicate[];
  isDisabled: boolean;
}

/**
 * 2k on the check of a file: the numbers a draft has already. One is told as design 4.17 draws it,
 * the notice, then the choice; several stand in one card, a line each, 50 a page: a file taken in
 * twice has them all.
 */
export const EntryCheckDuplicates = ({ duplicates, ...merging }: IEntryCheckDuplicatesProps) => {
  const { t } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const { items, meta, setPage } = usePagedList(duplicates);
  const [first] = duplicates;
  if (!first) return null;

  if (duplicates.length === 1) {
    const { documentNumber } = first;
    return (
      <>
        <Callout title={t('duplicate.title', { documentNumber })} tone="warning">
          <DuplicateSentences company={company} duplicate={first} />
        </Callout>
        <EntryDuplicateChoice duplicate={first} {...merging} />
      </>
    );
  }
  return (
    <>
      <EntrySectionCard
        note={t('documents', countOf(duplicates.length))}
        title={t('duplicate.card')}
      >
        <ul className={cn(styles.list, 'mindra-text-sm-regular')}>
          {items.map((duplicate) => (
            <li key={duplicate.rowNo} className={styles.item}>
              <div>
                <DuplicateSentences company={company} duplicate={duplicate} />
              </div>
              <EntryDuplicateChoice duplicate={duplicate} {...merging} />
            </li>
          ))}
        </ul>
      </EntrySectionCard>
      {meta.totalPages > 1 ? <BookPager meta={meta} onPageChange={setPage} /> : null}
    </>
  );
};
