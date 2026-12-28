import { useTranslation } from 'react-i18next';

import { isConnectionLost } from '@/lib';
import { Button, Callout, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

interface IReadFailureProps {
  error: unknown;
  /** The sentence of a failure other than a lost connection. */
  describeError: (error: unknown) => string;
  onRetry: () => void;
}

/**
 * A read that failed inside a screen or a dialog of FIN-02: a lost connection says MSG-CHUNG-35,
 * never that nothing was saved. "Tải lại" reads again.
 */
export const ReadFailure = ({ error, describeError, onRetry }: IReadFailureProps) => {
  const { t } = useTranslation('common');
  return (
    <Callout
      title={isConnectionLost(error) ? t('error.connectionLost') : describeError(error)}
      tone="destructive"
    >
      <Button onClick={onRetry} type="button" variant="outline">
        {t('error.reload')}
      </Button>
    </Callout>
  );
};

interface IReadFailureDialogProps extends IReadFailureProps {
  title: string;
  closeLabel: string;
  onClose: () => void;
}

/** In the place of a form whose choices could not be read. */
export const ReadFailureDialog = ({
  title,
  closeLabel,
  onClose,
  ...failure
}: IReadFailureDialogProps) => (
  <Dialog open onOpenChange={onClose}>
    <DialogHeader>
      <DialogTitle>{title}</DialogTitle>
    </DialogHeader>
    <ReadFailure {...failure} />
    <DialogFooter>
      <Button onClick={onClose} variant="outline">
        {closeLabel}
      </Button>
    </DialogFooter>
  </Dialog>
);
