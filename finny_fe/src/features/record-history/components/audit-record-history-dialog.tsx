import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Button, Callout, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import { EMPTY_HISTORY_RANGE } from '../config';
import { useAuditRecordHistoryQuery } from '../hooks';
import { RecordHistoryPanel } from './record-history-panel';
import styles from './record-history.module.css';

import type { IAuditHistoryTarget, TFormatHistoryChange, TFormatHistoryKey } from '../types';

interface IAuditRecordHistoryProps {
  target: IAuditHistoryTarget;
  /** The name of the record on the line that was opened, until the answer names it. */
  label: string | null;
  formatEntry: TFormatHistoryChange;
  formatKey?: TFormatHistoryKey;
  onClose: () => void;
}

/** Mounted with the frame: every opening starts with both days empty and reads again. */
const AuditRecordHistory = ({
  target,
  label,
  formatEntry,
  formatKey,
  onClose,
}: IAuditRecordHistoryProps) => {
  const { t } = useTranslation('common');
  const [range, setRange] = useState(EMPTY_HISTORY_RANGE);
  const query = useAuditRecordHistoryQuery(target, range);
  const answer = query.data?.pages[0];
  const name = answer?.objectLabel ?? label;

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {name === null ? t('history.dialogTitle') : t('history.dialogTitleOf', { record: name })}
        </DialogTitle>
      </DialogHeader>
      {answer?.isDeleted ? <Callout title={t('history.deleted')} tone="info" /> : null}
      <RecordHistoryPanel
        formatEntry={formatEntry}
        formatKey={formatKey}
        onRangeChange={setRange}
        query={query}
        range={range}
      />
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('history.close')}
        </Button>
      </DialogFooter>
    </>
  );
};

interface IAuditRecordHistoryDialogProps extends Omit<IAuditRecordHistoryProps, 'target'> {
  /** The record whose history shows; `null` while the frame is closed. */
  target: IAuditHistoryTarget | null;
}

/**
 * "Xem lịch sử bản ghi" of the access log (FIN-21 UC-02 step 6): the history of the record of a
 * line in a frame at the right of the screen, over the log, with "Đóng". A record that was deleted
 * says so (UC-03 A3). Esc closes the frame and nothing under it.
 */
export const AuditRecordHistoryDialog = ({ target, ...rest }: IAuditRecordHistoryDialogProps) => (
  <Dialog className={styles.sideFrame} onOpenChange={rest.onClose} open={target !== null}>
    {target === null ? null : (
      // Another record is another history: its days and its opened milestones start over.
      <AuditRecordHistory
        key={`${target.objectType}:${target.objectId}`}
        target={target}
        {...rest}
      />
    )}
  </Dialog>
);
