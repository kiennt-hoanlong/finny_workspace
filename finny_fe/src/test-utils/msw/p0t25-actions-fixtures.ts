import { EPartnerStatus } from '@finny/shared';

import { partnerFixture } from './fixtures';

import type { IPartner } from '@finny/shared';

/**
 * `partnerFixture` once merged into DT00125: it no longer changes, so the partner page offers no
 * action for it (UC 4.3, 1a).
 */
export const partnerMergedFixture: IPartner = {
  ...partnerFixture,
  status: EPartnerStatus.Merged,
  mergedInto: { id: 'pt-125', code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' },
};
