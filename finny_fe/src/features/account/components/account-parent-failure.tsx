import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getErrorTextKey, isApiError, isConnectionLost, isReadPaused } from '@/lib';
import { Button, Callout } from '@mindra-ui';

import { useAccountErrorText } from '../use-account-error-text';

import type { useAccountParentQuery } from '../hooks';

interface IAccountParentFailureProps {
  read: ReturnType<typeof useAccountParentQuery>;
}

/** The id to quote for a failure of the server no other sentence explains (FIN-01 mục 6 dòng 14). */
const getLookupCode = (error: unknown): string | undefined =>
  isApiError(error) && error.status >= 500 && getErrorTextKey(error) === 'error.unexpected'
    ? error.requestId
    : undefined;

/**
 * Why the parent of the account could not be read, and the button that reads it again (FIN-02
 * mục 2.3 dòng 7, 12): "Sửa" waits for it.
 */
export const AccountParentFailure = ({ read }: IAccountParentFailureProps) => {
  const { t } = useTranslation('common');
  const errorText = useAccountErrorText();
  // A new read clears the error of the query: the sentence stays until it answers.
  const [retriedError, setRetriedError] = useState<unknown>(null);
  const error: unknown = read.error ?? (read.isFetching ? retriedError : null);
  const isLost = isReadPaused(read) || isConnectionLost(error);

  if (read.data || (!error && !isLost)) return null;

  const lookupCode = getLookupCode(error);
  const failureText = lookupCode
    ? t('error.unexpectedWithCode', { code: lookupCode })
    : errorText(error);
  const handleRetry = (): void => {
    setRetriedError(error);
    void read.refetch();
  };

  return (
    <Callout title={isLost ? t('error.connectionLost') : failureText} tone="destructive">
      <Button disabled={read.isFetching} onClick={handleRetry} size="sm" variant="outline">
        {isLost ? t('error.reload') : t('error.retry')}
      </Button>
    </Callout>
  );
};
