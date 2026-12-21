import { useState } from 'react';

import { EJournalEntryStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import {
  Button,
  Callout,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  Skeleton,
} from '@mindra-ui';

import { useJournalRevisionsQuery } from '../../hooks';
import { CorrectionCard } from '../correction-card';
import { useCorrectionErrorText } from '../use-correction-error-text';
import { RevisionSnapshotDialog } from './revision-snapshot-dialog';
import styles from './revisions.module.css';

import type { IJournalEntryDetail, IJournalRevision } from '@finny/shared';

/** The rows once read, newest first, each with "Xem bản chụp". */
const RevisionRows = ({
  revisions,
  onOpen,
}: {
  revisions: IJournalRevision[];
  onOpen: (revision: IJournalRevision) => void;
}) => {
  const { t } = useTranslation('journalAmend');
  return (
    <div className={styles.scroll}>
      <DataGrid className={styles.grid}>
        <GridHead>
          <GridRow>
            <GridHeaderCell className={styles.no}>{t('revisions.column.no')}</GridHeaderCell>
            <GridHeaderCell className={styles.kind}>{t('revisions.column.kind')}</GridHeaderCell>
            <GridHeaderCell className={styles.actor}>{t('revisions.column.actor')}</GridHeaderCell>
            <GridHeaderCell className={styles.at}>{t('revisions.column.at')}</GridHeaderCell>
            <GridHeaderCell>{t('revisions.column.reason')}</GridHeaderCell>
            <GridHeaderCell className={styles.open}>{t('revisions.column.open')}</GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {revisions.map((revision) => (
            <GridRow key={revision.revisionNo}>
              <GridCell>{revision.revisionNo}</GridCell>
              <GridCell>{t(`revisions.kind.${revision.kind}`)}</GridCell>
              <GridCell>{revision.actor.name}</GridCell>
              <GridCell>{formatVnDateTime(new Date(revision.at))}</GridCell>
              <GridCell className={styles.reason} title={revision.reason}>
                {revision.reason}
              </GridCell>
              <GridCell>
                <Button
                  aria-label={t('revisions.openLabel', { no: revision.revisionNo })}
                  size="sm"
                  variant="link"
                  onClick={() => {
                    onOpen(revision);
                  }}
                >
                  {t('revisions.open')}
                </Button>
              </GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
    </div>
  );
};

/**
 * "Lịch sử sửa" of an entry (QT-29, route 3.5): each amendment and cancellation with who, when and
 * why, and "Xem bản chụp". Shown once the entry was amended or cancelled. Temporary: the design draws no frame for
 * it yet, so it takes the look of "Bút toán liên quan".
 */
export const EntryRevisionsCard = ({ entry }: { entry: IJournalEntryDetail }) => {
  const { t } = useTranslation('journalAmend');
  const sayError = useCorrectionErrorText();
  // A cancellation writes a revision without counting as an amendment (`revisionCount`).
  const hasRevisions = entry.revisionCount > 0 || entry.status === EJournalEntryStatus.Cancelled;
  const revisions = useJournalRevisionsQuery(hasRevisions ? entry.id : null);
  const [shown, setShown] = useState<IJournalRevision | null>(null);

  if (!hasRevisions) return null;
  return (
    <CorrectionCard title={t('revisions.title')}>
      {revisions.isPending ? <Skeleton className={styles.loading} /> : null}
      {revisions.isError ? (
        <div className={styles.problem}>
          <Callout title={t('revisions.failed')} tone="destructive">
            {sayError(revisions.error)}
          </Callout>
        </div>
      ) : null}
      {revisions.data ? <RevisionRows onOpen={setShown} revisions={revisions.data} /> : null}
      {shown ? (
        <RevisionSnapshotDialog
          entryId={entry.id}
          revision={shown}
          onClose={() => {
            setShown(null);
          }}
        />
      ) : null}
    </CorrectionCard>
  );
};
