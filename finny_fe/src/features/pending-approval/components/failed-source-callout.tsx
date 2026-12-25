import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { Button, Callout } from '@mindra-ui';

import styles from './pending-approval.module.css';

import type { IFailedApprovalSource } from '../types';

/** Which kind of request is missing from the list, why, and the way to read it again. */
export const FailedSourceCallout = ({ kind, error, retry }: IFailedApprovalSource) => {
  const { t } = useTranslation(['pendingApproval', 'common']);
  return (
    <Callout title={t(`loadFailed.${kind}`)} tone="warning">
      <div className={styles.failure}>
        <p className={styles.failureText}>
          {error ? t(getErrorTextKey(error), { ns: 'common' }) : t('loading', { ns: 'common' })}
        </p>
        <Button disabled={error === null} onClick={retry} size="sm" variant="outline">
          {t('error.retry', { ns: 'common' })}
        </Button>
      </div>
    </Callout>
  );
};
