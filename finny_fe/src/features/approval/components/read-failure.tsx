import { useTranslation } from 'react-i18next';

import { gateView, isConnectionLost, NetworkError } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from '@mindra-ui';

import styles from './approval.module.css';

import type { IKeptRead } from '@/lib';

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

interface IReadStateProps {
  /** First reads, each through `useKeptRead`. */
  reads: readonly IKeptRead<unknown>[];
  describeError: (error: unknown) => string;
}

/** What the browser holds back offline is a lost connection too (FIN-01 mục 6 dòng 17). */
const HELD_BACK = new NetworkError();

/**
 * In a form, about the lists its fields choose from: being read, or why they could not be, with
 * "Tải lại". What was typed and what is saved stay in the form.
 */
export const ChoiceReadNotice = ({ reads, describeError }: IReadStateProps) => {
  const { t } = useTranslation('common');
  const view = gateView(reads);
  if (view.state === 'ready') return null;
  if (view.state === 'reading') {
    return (
      <p className={`${styles.reading} mindra-text-sm-regular`} role="status">
        {t('loading')}
      </p>
    );
  }
  const error = view.state === 'failed' ? view.error : HELD_BACK;
  return <ReadFailure describeError={describeError} error={error} onRetry={view.onRetry} />;
};

interface IReadGateDialogProps extends IReadStateProps {
  title: string;
  closeLabel: string;
  onClose: () => void;
}

/**
 * In the place of a form until everything it stands on is read: the press that opened it is
 * answered at once, and "Tải lại" never takes it away. It holds nothing typed: it closes at once.
 */
export const ReadGateDialog = ({
  title,
  closeLabel,
  onClose,
  reads,
  describeError,
}: IReadGateDialogProps) => {
  const { t } = useTranslation('common');
  const { state } = gateView(reads);
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      {state === 'failed' || state === 'offline' ? (
        <ChoiceReadNotice describeError={describeError} reads={reads} />
      ) : (
        <Skeleton
          aria-busy="true"
          aria-label={t('loading')}
          className={styles.gate}
          role="status"
        />
      )}
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          {closeLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
