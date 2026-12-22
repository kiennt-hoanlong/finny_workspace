import { useTranslation } from 'react-i18next';

import { getApprovalErrorText } from './approval-error-text';

import type { EApprovalRequestKind } from '@finny/shared';

/** The sentence of a failed request on the requests to the CEO, of `kind` when given. */
export const useApprovalErrorText = (kind?: EApprovalRequestKind): ((error: unknown) => string) => {
  const { t } = useTranslation('approval');
  const { t: tCommon } = useTranslation('common');
  return (error) => getApprovalErrorText(error, t, tCommon, kind);
};
