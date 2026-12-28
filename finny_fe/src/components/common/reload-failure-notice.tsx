import { useTranslation } from 'react-i18next';

import { retryFailedReloads, summarizeFailedReloads, useFailedReloads } from '@/lib';
import { Button, Callout } from '@mindra-ui';

import { RequestIdLine } from './request-id-line';
import styles from './state.module.css';

/**
 * Above a page that stays on screen though reading it again failed (`useKeptRead`), whatever is
 * open on it. One notice for every read of the page: a lost connection has its own sentence and
 * button (MSG-CHUNG-35). It goes by itself once the reads go through, or the page is left.
 */
export const ReloadFailureNotice = () => {
  const { t } = useTranslation('common');
  const failure = summarizeFailedReloads(useFailedReloads());

  if (!failure) return null;
  const { isConnectionLost, requestId } = failure;
  return (
    <Callout
      title={t(isConnectionLost ? 'error.connectionLost' : 'error.title')}
      tone="destructive"
    >
      <div className={styles.state}>
        <RequestIdLine id={requestId} />
        <Button onClick={retryFailedReloads} variant="outline">
          {t(isConnectionLost ? 'error.reload' : 'error.retry')}
        </Button>
      </div>
    </Callout>
  );
};
