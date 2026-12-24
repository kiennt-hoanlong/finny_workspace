import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import { ConnectionLostState } from './connection-lost-state';
import { RequestIdLine } from './request-id-line';
import styles from './state.module.css';
import { useConnectionLost } from './use-connection-lost';

interface IErrorStateProps {
  onRetry: () => void;
  /** Shown for the user to quote in a report: it finds the request in the logs of both servers. */
  requestId?: string;
  /** What failed, when the caller holds it; otherwise the reads on screen tell. */
  error?: unknown;
}

/**
 * In the place of a page or a list that failed to load. A lost connection has its own sentence and
 * button (MSG-CHUNG-35); both call `onRetry`.
 */
export const ErrorState = ({ onRetry, requestId, error }: IErrorStateProps) => {
  const { t } = useTranslation('common');
  const isConnectionLost = useConnectionLost(error);

  if (isConnectionLost) return <ConnectionLostState onRetry={onRetry} requestId={requestId} />;
  return (
    <div className={styles.state} role="alert">
      <h2 className={styles.title}>{t('error.title')}</h2>
      <RequestIdLine id={requestId} />
      <Button onClick={onRetry} variant="outline">
        {t('error.retry')}
      </Button>
    </div>
  );
};
