import { useTranslation } from 'react-i18next';

import { getErrorTextKey, isConnectionLost } from '@/lib';
import { Button, Callout } from '@mindra-ui';

interface IHistoryFailureProps {
  /** `null` while the browser is offline and the read waits: the connection is lost too. */
  error: Error | null;
  onRetry: () => void;
}

/** Why the changes cannot be read, and "Tải lại" (mục 6 dòng 17, MSG-CHUNG-35). */
export const HistoryFailure = ({ error, onRetry }: IHistoryFailureProps) => {
  const { t } = useTranslation('common');
  const isLost = error === null || isConnectionLost(error);

  return (
    <Callout title={t(isLost ? 'error.connectionLost' : getErrorTextKey(error))} tone="destructive">
      <Button onClick={onRetry} variant="outline">
        {t('error.reload')}
      </Button>
    </Callout>
  );
};
