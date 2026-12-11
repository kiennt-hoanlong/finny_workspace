import { useTranslation } from 'react-i18next';

import type { IReviewLoginAttempt } from '@finny/shared';

/**
 * Why an attempt failed, in words. The reasons are those the backend records (QT-06 a); one it
 * adds later shows as sent until it has a sentence.
 */
export const useFailureReason = () => {
  const { t } = useTranslation('accessReview');
  return ({ failureReason }: IReviewLoginAttempt): string =>
    failureReason ? t(`attempts.reason.${failureReason}`, { defaultValue: failureReason }) : '';
};
