import { useTranslation } from 'react-i18next';

import { formatReviewDevice } from '../format';

import type { IReviewSession } from '@finny/shared';

/** The words a session row shows: who (marked when it is the viewer's), the device, the company. */
export const useSessionLabels = () => {
  const { t } = useTranslation('accessReview');
  return {
    getUser: (session: IReviewSession): string =>
      session.isCurrent ? t('sessions.you', { name: session.userName }) : session.userName,
    getDevice: (session: IReviewSession): string =>
      formatReviewDevice(t(`sessions.device.${session.device}`), session.browser),
    getCompany: (session: IReviewSession): string =>
      session.workingCompanyName ?? t('sessions.noCompany'),
  };
};
