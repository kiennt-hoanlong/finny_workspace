import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  getErrorTextKey,
  hasErrorCode,
  isApiError,
  isConnectionLost,
  isReadLost,
  isReadPaused,
} from '@/lib';
import { Button, Callout, cn } from '@mindra-ui';

import styles from './list-filter.module.css';

import type { UseQueryResult } from '@tanstack/react-query';

import type { TErrorTextKey } from '@/lib';

const SERVER_ERROR = 500;

/** The read waits for the network: it failed without an error. */
const HELD_BACK = 'held-back';

type TFailure = Error | typeof HELD_BACK;

/** The user is being led away from the page, where the reason is told (`useRefusedReads`). */
const isRefusal = (failure: TFailure): boolean =>
  hasErrorCode(
    failure,
    EApiErrorCode.PermissionDenied,
    EApiErrorCode.Forbidden,
    EApiErrorCode.ResignedProfileOnly,
  );

/** The id to quote for an unexpected failure of the server (FIN-01 mục 6 dòng 14, MSG-CHUNG-33). */
const getLookupCode = (failure: TFailure): string | undefined =>
  isApiError(failure) && failure.status >= SERVER_ERROR ? failure.requestId : undefined;

/** `error.timeout` warns of a change that may have been made: a read makes none (lesson L-012). */
const getReadErrorTextKey = (failure: TFailure): TErrorTextKey => {
  const key = getErrorTextKey(failure);
  return key === 'error.timeout' ? 'error.unexpected' : key;
};

const getCurrentFailure = (read: UseQueryResult): TFailure | null =>
  read.error ?? (isReadPaused(read) ? HELD_BACK : null);

interface IFiltersFailureProps {
  /** The read of what the filters offer. */
  read: UseQueryResult;
  /** The read of the list under the toolbar, which has a sentence of its own for a lost connection. */
  list: UseQueryResult;
  className?: string;
}

/**
 * In a toolbar, after its filters: why what they offer could not be read, or read again, and the
 * button that does (FIN-01 mục 6 dòng 14, 17; lessons L-014, L-029). The list and the options already
 * here stay in use. A connection lost for the list as well is told once, by the list.
 */
export const FiltersFailure = ({ read, list, className }: IFiltersFailureProps) => {
  const { t } = useTranslation('common');
  // A first read that starts over has no error any more: the sentence stays until it answers.
  const [lastFailure, setLastFailure] = useState<TFailure | null>(null);
  const currentFailure = getCurrentFailure(read);
  if (currentFailure && currentFailure !== lastFailure) setLastFailure(currentFailure);

  const failure = currentFailure ?? (read.isPending ? lastFailure : null);
  if (!failure || isRefusal(failure)) return null;
  const isLost = failure === HELD_BACK || isConnectionLost(failure);
  if (isLost && (list.isPending || isReadLost(list))) return null;

  const lookupCode = getLookupCode(failure);
  const failureText = lookupCode
    ? t('error.unexpectedWithCode', { code: lookupCode })
    : t(getReadErrorTextKey(failure));
  const handleRetry = (): void => {
    if (!read.isFetching) void read.refetch();
  };

  return (
    <Callout
      className={cn(styles.failure, className)}
      title={isLost ? t('error.connectionLost') : failureText}
      tone="destructive"
    >
      <Button
        aria-disabled={read.isFetching || undefined}
        className={styles.retry}
        onClick={handleRetry}
        size="sm"
        variant="outline"
      >
        {isLost ? t('error.reload') : t('error.retry')}
      </Button>
    </Callout>
  );
};
