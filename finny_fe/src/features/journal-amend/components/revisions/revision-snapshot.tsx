import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { EntryLinesTable } from '@/features/journal-book';
import { cn, formatIsoAsVnDate } from '@mindra-ui';

import styles from './revisions.module.css';

import type { TJournalRevisionSnapshot } from '@finny/shared';

interface IRevisionSnapshotProps {
  /** "Bản trước" or "Bản sau". */
  title: string;
  snapshot: TJournalRevisionSnapshot;
}

/** One side of "Xem bản chụp": the boxes of "Thông tin chung" as they stood, then the lines. */
export const RevisionSnapshot = ({ title, snapshot }: IRevisionSnapshotProps) => {
  const { t } = useTranslation('journalAmend');
  const titleId = useId();
  const fields = [
    { key: 'postingDate', value: formatIsoAsVnDate(snapshot.postingDate) },
    {
      key: 'documentDate',
      value: snapshot.documentDate ? formatIsoAsVnDate(snapshot.documentDate) : null,
    },
    { key: 'documentType', value: snapshot.documentType?.name ?? null },
    { key: 'documentNumber', value: snapshot.documentNumber },
    { key: 'description', value: snapshot.description },
  ] as const;

  return (
    <section aria-labelledby={titleId} className={styles.snapshot}>
      <h3 className={cn(styles.snapshotTitle, 'mindra-text-sm-semibold')} id={titleId}>
        {title}
      </h3>
      <dl className={styles.fields}>
        {fields.map(({ key, value }) => (
          <div key={key} className={styles.field}>
            <dt className={cn(styles.label, 'mindra-text-xs-regular')}>
              {t(`revisions.field.${key}`)}
            </dt>
            <dd className={cn(styles.value, 'mindra-text-sm-regular')}>
              {value ?? t('revisions.empty')}
            </dd>
          </div>
        ))}
      </dl>
      <EntryLinesTable currencyCode={snapshot.currencyCode} lines={snapshot.lines} />
    </section>
  );
};
