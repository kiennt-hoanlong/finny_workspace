import { EJournalEntryStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { Card, cn, formatIsoAsVnDate } from '@mindra-ui';

import styles from './book-card.module.css';
import { EntryFieldRows } from './entry-field-rows';

import type { TFunction } from 'i18next';

import type { IEntrySlotProps } from './entry-detail-slots';
import type { IEntryField, IEntryFieldRow } from './entry-field-rows';

const formatMoment = (at: string | null): string | null =>
  at ? formatVnDateTime(new Date(at)) : null;

/** Who made the entry, and who last acted on it: the poster, or who cancelled it and why. */
const peopleFields = (
  entry: IEntrySlotProps['entry'],
  t: TFunction<'journalBook'>,
): IEntryField[] =>
  entry.status === EJournalEntryStatus.Cancelled
    ? [
        { label: t('entry.info.createdBy'), value: entry.createdBy.name },
        { label: t('entry.info.cancelledBy'), value: entry.cancelledBy?.name },
        { label: t('entry.info.cancelledAt'), value: formatMoment(entry.cancelledAt) },
        { label: t('entry.info.cancelReason'), value: entry.cancelReason },
      ]
    : [
        { label: t('entry.info.createdBy'), value: entry.createdBy.name },
        { label: t('entry.info.updatedBy'), value: entry.updatedBy?.name },
        { label: t('entry.info.postedBy'), value: entry.postedBy?.name },
        { label: t('entry.info.postedAt'), value: formatMoment(entry.postedAt) },
      ];

/**
 * "Thông tin chung" of an entry (Figma 1475:262667, D9 of the plan): the days and the document on
 * the first two rows as the design draws them, the people on a third, as the cancelled entry
 * draws them.
 */
export const EntryInfoCard = ({ entry }: IEntrySlotProps) => {
  const { t } = useTranslation('journalBook');
  const expected = entry.expectedDocumentNumber
    ? t('entry.info.expectedNumber', { number: entry.expectedDocumentNumber })
    : null;
  const rows: IEntryFieldRow[] = [
    {
      id: 'days',
      fields: [
        { label: t('entry.info.postingDate'), value: formatIsoAsVnDate(entry.postingDate) },
        {
          label: t('entry.info.documentDate'),
          value: entry.documentDate ? formatIsoAsVnDate(entry.documentDate) : null,
        },
        { label: t('entry.info.documentType'), value: entry.documentType?.name },
      ],
    },
    {
      id: 'document',
      fields: [
        { label: t('entry.info.documentNumber'), value: entry.documentNumber ?? expected },
        { label: t('entry.info.kind'), value: t(`entry.kind.${entry.kind}`) },
        { label: t('entry.info.currency'), value: entry.currencyCode },
      ],
    },
    { id: 'people', fields: peopleFields(entry, t) },
  ];

  return (
    <Card className={styles.card}>
      <div className={styles.header}>
        <h2 className={cn(styles.title, 'mindra-text-base-semibold')}>{t('entry.info.title')}</h2>
      </div>
      <EntryFieldRows rows={rows} />
    </Card>
  );
};
