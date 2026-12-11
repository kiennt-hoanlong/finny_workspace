import { ELoginAttemptResult } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/** Figma 736:309861: green for a success, red for a failure. */
const RESULT_VARIANTS = {
  [ELoginAttemptResult.Success]: 'success',
  [ELoginAttemptResult.Failed]: 'destructive',
} as const satisfies Record<ELoginAttemptResult, TBadgeVariant>;

export const LoginAttemptResultBadge = ({ result }: { result: ELoginAttemptResult }) => {
  const { t } = useTranslation('accessReview');
  return <Badge variant={RESULT_VARIANTS[result]}>{t(`attempts.resultLabel.${result}`)}</Badge>;
};
