import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import { RequestIdLine } from './request-id-line';
import styles from './state.module.css';

interface IConnectionLostStateProps {
  onRetry: () => void;
  /** Of the answer this app's server gave when it could not reach the backend. */
  requestId?: string;
}

/** MSG-CHUNG-35: no answer from Finny while a page or a list loads. */
export const ConnectionLostState = ({ onRetry, requestId }: IConnectionLostStateProps) => {
  const { t } = useTranslation('common');
  return (
    <div className={styles.state} role="alert">
      <h2 className={styles.title}>{t('error.connectionLost')}</h2>
      <RequestIdLine id={requestId} />
      <Button onClick={onRetry} variant="outline">
        {t('error.reload')}
      </Button>
    </div>
  );
};
