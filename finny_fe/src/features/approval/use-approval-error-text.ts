import { useTranslation } from 'react-i18next';

import { getApprovalErrorText } from './approval-error-text';

/** The sentence of a failed request on the requests to the CEO. */
export const useApprovalErrorText = (): ((error: unknown) => string) => {
  const { t } = useTranslation('approval');
  const { t: tCommon } = useTranslation('common');
  return (error) => getApprovalErrorText(error, t, tCommon);
};
