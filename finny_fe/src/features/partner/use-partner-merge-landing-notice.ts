import { useLocation } from 'react-router';

import { partnerMergeLandingStateSchema } from './schemas';

/**
 * The compare page was opened by "Thêm đề xuất" for a pair that already had a suggestion waiting
 * (UC 4.9, exception 1d): the page says so. The router state goes with the history entry, so
 * Back and Forward bring the notice back, and a link to the page never shows it.
 */
export const usePartnerMergeLandingNotice = (): boolean =>
  partnerMergeLandingStateSchema.safeParse(useLocation().state).success;
