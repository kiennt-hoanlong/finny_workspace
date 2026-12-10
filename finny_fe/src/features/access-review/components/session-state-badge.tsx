import { ESessionState } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/** Figma 736:309190 and 739:105164: green while open, neutral once over. */
const STATE_VARIANTS = {
  [ESessionState.Open]: 'success',
  [ESessionState.Expired]: 'secondary',
  [ESessionState.Ended]: 'secondary',
} as const satisfies Record<ESessionState, TBadgeVariant>;

export const SessionStateBadge = ({ state }: { state: ESessionState }) => {
  const { t } = useTranslation('accessReview');
  return <Badge variant={STATE_VARIANTS[state]}>{t(`sessions.state.${state}`)}</Badge>;
};
