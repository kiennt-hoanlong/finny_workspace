import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import styles from './state.module.css';

interface IErrorStateProps {
  onRetry: () => void;
  /** Shown for the user to quote in a report: it finds the request in the logs of both servers. */
  requestId?: string;
}

export const ErrorState = ({ onRetry, requestId }: IErrorStateProps) => {
  const { t } = useTranslation('common');
  return (
    <div className={styles.state} role="alert">
      <h2 className={styles.title}>{t('error.title')}</h2>
      {requestId ? (
        <p className={styles.detail}>{t('error.requestId', { id: requestId })}</p>
      ) : null}
      <Button onClick={onRetry} variant="outline">
        {t('error.retry')}
      </Button>
    </div>
  );
};
