import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { cn } from '@mindra-ui';

import { countOf } from '../format';
import { usePagedList } from '../use-paged-list';
import { EntrySectionCard } from './entry-section-card';
import styles from './entry-sentence-card.module.css';

import type { IRowSentence } from '../types';

interface IEntrySentenceCardProps {
  title: string;
  sentences: readonly IRowSentence[];
  /** The sentences are of the choices before the last one, whose answer is on its way. */
  isStale: boolean;
}

/**
 * "Chỉ nhắc" and "Dòng thiếu thông tin" of the check of a file, which design 4.17 does not draw:
 * cards like "Chứng từ bị bỏ qua", a sentence a line, by row of the file, 50 a page.
 */
export const EntrySentenceCard = ({ title, sentences, isStale }: IEntrySentenceCardProps) => {
  const { t } = useTranslation('entryImport');
  const { items, meta, setPage } = usePagedList(sentences);

  return (
    <>
      <EntrySectionCard
        isStale={isStale}
        note={t('sentences', countOf(sentences.length))}
        title={title}
      >
        <ul className={cn(styles.list, 'mindra-text-sm-regular')}>
          {items.map(({ text }) => (
            <li key={text} className={styles.sentence}>
              {text}
            </li>
          ))}
        </ul>
      </EntrySectionCard>
      {meta.totalPages > 1 ? <BookPager meta={meta} onPageChange={setPage} /> : null}
    </>
  );
};
