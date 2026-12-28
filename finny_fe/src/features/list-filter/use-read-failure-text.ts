import { useTranslation } from 'react-i18next';

import { getErrorTextKey, isApiError, isConnectionLost } from '@/lib';

const SERVER_ERROR = 500;

/** The id to quote for an unexpected failure of the server (FIN-01 mục 6 dòng 14, MSG-CHUNG-33). */
const getLookupCode = (error: unknown): string | undefined =>
  isApiError(error) && error.status >= SERVER_ERROR ? error.requestId : undefined;

/** The sentence for a read that failed, the same wherever the page tells it (MSG-CHUNG-33, 35). */
export const useReadFailureText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('common');
  return (error) => {
    if (isConnectionLost(error)) return t('error.connectionLost');
    const lookupCode = getLookupCode(error);
    if (lookupCode) return t('error.unexpectedWithCode', { code: lookupCode });
    const key = getErrorTextKey(error);
    // `error.timeout` warns of a change that may have been made: a read makes none (lesson L-012).
    return t(key === 'error.timeout' ? 'error.unexpected' : key);
  };
};
