import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { Button, cn } from '@mindra-ui';

import styles from './entry-section-failure.module.css';

interface IEntrySectionFailureProps {
  error: Error;
  onRetry: () => void;
}

/** What a card of an import says while what it lists could not be read, and the way to try again. */
export const EntrySectionFailure = ({ error, onRetry }: IEntrySectionFailureProps) => {
  const { t } = useTranslation('common');

  return (
    <div className={styles.failed}>
      <p className={cn(styles.error, 'mindra-text-sm-regular')} role="alert">
        {t(getErrorTextKey(error))}
      </p>
      <Button onClick={onRetry} size="sm" variant="outline">
        {t('error.retry')}
      </Button>
    </div>
  );
};
