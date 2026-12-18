import { EJournalRevisionKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from '@mindra-ui';

import { useJournalRevisionQuery } from '../../hooks';
import { useCorrectionErrorText } from '../use-correction-error-text';
import { RevisionSnapshot } from './revision-snapshot';
import styles from './revisions.module.css';

import type { IJournalRevision, IJournalRevisionDetail } from '@finny/shared';

interface IRevisionSnapshotDialogProps {
  entryId: string;
  revision: IJournalRevision;
  onClose: () => void;
}

/** The two sides once read: a cancellation has no "after", the entry left the books as it was. */
const RevisionSides = ({ detail }: { detail: IJournalRevisionDetail }) => {
  const { t } = useTranslation('journalAmend');
  return (
    <>
      <RevisionSnapshot snapshot={detail.before} title={t('revisions.before')} />
      {detail.after ? (
        <RevisionSnapshot snapshot={detail.after} title={t('revisions.after')} />
      ) : (
        <p className={styles.noAfter}>{t('revisions.noAfter')}</p>
      )}
    </>
  );
};

/**
 * "Xem bản chụp" of one revision (QT-29, route 3.6): the entry before it and after it. Temporary:
 * the design draws no frame for it yet.
 */
export const RevisionSnapshotDialog = ({
  entryId,
  revision,
  onClose,
}: IRevisionSnapshotDialogProps) => {
  const { t } = useTranslation('journalAmend');
  const sayError = useCorrectionErrorText();
  const detail = useJournalRevisionQuery({ entryId, revisionNo: revision.revisionNo });
  const kind = revision.kind === EJournalRevisionKind.Cancel ? 'cancel' : 'amend';

  return (
    <Dialog open className={styles.dialog} onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('revisions.snapshotTitle', { no: revision.revisionNo })}</DialogTitle>
        <DialogDescription>
          {t(`revisions.snapshotDescription.${kind}`, { reason: revision.reason })}
        </DialogDescription>
      </DialogHeader>
      <div className={styles.sides}>
        {detail.isPending ? <Skeleton className={styles.loading} /> : null}
        {detail.isError ? (
          <Callout title={t('revisions.failed')} tone="destructive">
            {sayError(detail.error)}
          </Callout>
        ) : null}
        {detail.data ? <RevisionSides detail={detail.data} /> : null}
      </div>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('revisions.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
