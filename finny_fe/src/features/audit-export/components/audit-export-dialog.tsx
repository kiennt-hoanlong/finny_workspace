import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import {
  BusyButton,
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  formatVnNumber,
} from '@mindra-ui';

import { getAuditExportErrorText } from '../error-text';

interface IAuditExportDialogProps {
  /** The lines the file will hold; `null` when the count could not be read. */
  count: number | null;
  countError: unknown;
  isRunning: boolean;
  onConfirm: () => void;
  onRetryCount: () => void;
  onClose: () => void;
}

/**
 * UC-04 step 2: says how many lines will be exported and asks. "Không" and Esc only close it: an
 * export already asked for goes on (decided by the owner, 31/12/2026). When the count could not be
 * read it says why, with "Tải lại", and asks nothing.
 */
export const AuditExportDialog = ({
  count,
  countError,
  isRunning,
  onConfirm,
  onRetryCount,
  onClose,
}: IAuditExportDialogProps) => {
  const { t } = useTranslation('auditExport');
  const { t: tCommon } = useTranslation('common');
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('confirm.title')}</DialogTitle>
        {count !== null && (
          <DialogDescription>
            {t('confirm.question', { count: formatVnNumber(count, 0) })}
          </DialogDescription>
        )}
      </DialogHeader>
      {count === null && (
        <ReadFailure
          describeError={(error) => getAuditExportErrorText(error, t, tCommon)}
          error={countError}
          onRetry={onRetryCount}
        />
      )}
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          {count === null ? t('confirm.close') : t('confirm.no')}
        </Button>
        {count !== null && (
          <BusyButton
            autoFocus
            busyLabel={tCommon('processing')}
            isBusy={isRunning}
            onClick={onConfirm}
            type="button"
          >
            {t('confirm.yes')}
          </BusyButton>
        )}
      </DialogFooter>
    </Dialog>
  );
};
