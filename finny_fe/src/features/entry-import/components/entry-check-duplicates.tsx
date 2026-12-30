import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { Callout, cn } from '@mindra-ui';

import { countOf } from '../format';
import { composeDuplicateSentences } from '../sentences';
import styles from './entry-check-duplicates.module.css';
import { EntryDuplicateChoice } from './entry-duplicate-choice';
import { EntrySectionCard } from './entry-section-card';

import type { IEntryImportDuplicate } from '@finny/shared';

import type { TEntryCheck } from '../use-entry-check';

/** What the books have under the number already: an entry a sentence. */
const DuplicateSentences = ({ duplicate }: { duplicate: IEntryImportDuplicate }) => {
  const { t } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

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
 * the notice, then the choice; several stand in one card, a line each.
 */
export const EntryCheckDuplicates = ({ duplicates, ...merging }: IEntryCheckDuplicatesProps) => {
  const { t } = useTranslation('entryImport');
  const [first, ...others] = duplicates;
  if (!first) return null;

  if (others.length === 0) {
    const { documentNumber } = first;
    return (
      <>
        <Callout title={t('duplicate.title', { documentNumber })} tone="warning">
          <DuplicateSentences duplicate={first} />
        </Callout>
        <EntryDuplicateChoice duplicate={first} {...merging} />
      </>
    );
  }
  return (
    <EntrySectionCard note={t('documents', countOf(duplicates.length))} title={t('duplicate.card')}>
      <ul className={cn(styles.list, 'mindra-text-sm-regular')}>
        {duplicates.map((duplicate) => (
          <li key={duplicate.rowNo} className={styles.item}>
            <div>
              <DuplicateSentences duplicate={duplicate} />
            </div>
            <EntryDuplicateChoice duplicate={duplicate} {...merging} />
          </li>
        ))}
      </ul>
    </EntrySectionCard>
  );
};
