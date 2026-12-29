import { useTranslation } from 'react-i18next';

import { EntryFieldRows } from '@/features/journal-book';
import { formatIsoAsVnDate } from '@mindra-ui';

import { compareEntryFields } from '../compare';
import styles from './comparison.module.css';
import { VersionCard } from './version-card';

import type { IJournalEntry } from '@finny/shared';
import type { ReactNode } from 'react';

import type { IEntryField } from '@/features/journal-book';

import type { TComparedField } from '../compare';

/** What an entry says in a field, as the page of the entry writes it. */
const readField = (entry: IJournalEntry, field: TComparedField): string => {
  switch (field) {
    case 'postingDate':
      return formatIsoAsVnDate(entry.postingDate);
    case 'documentDate':
      return entry.documentDate ? formatIsoAsVnDate(entry.documentDate) : '';
    case 'documentType':
      return entry.documentType?.name ?? '';
    case 'documentNumber':
      return entry.documentNumber ?? '';
    case 'currency':
      return entry.currencyCode;
    case 'attachments':
      return entry.attachments.map(({ fileName }) => fileName).join(', ');
    default:
      return entry.description;
  }
};

/** Shown whatever they say; the others only when the versions differ in them. */
const DAYS = ['postingDate', 'documentDate', 'documentType'] as const;
const ON_DEMAND = ['description', 'currency', 'attachments'] as const;

interface IComparisonInfoCardProps {
  original: IJournalEntry;
  /** The entry as the MISA version has it. */
  misa: IJournalEntry;
}

/**
 * "Thông tin chung" over the two versions of an entry (Figma 1680:304638). The design draws an entry
 * whose versions differ in their lines alone; a field they differ in tells what each says.
 */
export const ComparisonInfoCard = ({ original, misa }: IComparisonInfoCardProps) => {
  const { t } = useTranslation(['misaVersion', 'journalBook']);
  const differing = compareEntryFields(original, misa);

  const tell = (field: TComparedField): ReactNode => {
    if (!differing.includes(field)) return readField(misa, field);
    const none = t('compare.none');
    return (
      <span className={styles.values}>
        <span>{t('compare.ofOriginal', { value: readField(original, field) || none })}</span>
        <span>{t('compare.ofMisa', { value: readField(misa, field) || none })}</span>
      </span>
    );
  };
  const toField = (field: TComparedField): IEntryField => ({
    label: t(`compare.field.${field}`),
    value: tell(field),
  });
  const onDemand = ON_DEMAND.filter((field) => differing.includes(field)).map(toField);

  return (
    <VersionCard title={t('journalBook:entry.info.title')}>
      <EntryFieldRows
        rows={[
          { id: 'days', fields: DAYS.map(toField) },
          {
            id: 'document',
            fields: [
              toField('documentNumber'),
              {
                label: t('journalBook:entry.info.kind'),
                value: t(`journalBook:entry.kind.${misa.kind}`),
              },
            ],
          },
          ...(onDemand.length > 0 ? [{ id: 'content', fields: onDemand }] : []),
        ]}
      />
    </VersionCard>
  );
};
