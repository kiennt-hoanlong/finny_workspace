import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { Callout } from '@mindra-ui';

import { formatPartnerMergeOutcome } from '../format';
import { partnerMergeDoneStateSchema } from '../schemas';

/**
 * "Nhớ gộp bên MISA của Hoàn Long: DT00131 vào DT00125" under the title of the partner kept, once the
 * merge has led here (UC 4.9 step 7, QT-13.7 c; Figma 3427:658664). The router state goes with the
 * history entry: Back and Forward bring the notice back, and a link to the page never shows it.
 */
export const PartnerMergeDoneNotice = () => {
  const { t } = useTranslation('partner');
  const mergeDone = partnerMergeDoneStateSchema.safeParse(useLocation().state).data?.mergeDone;
  const reminder =
    mergeDone && formatPartnerMergeOutcome(mergeDone, mergeDone.misaCompanies, t)?.misaReminder;

  return reminder ? <Callout title={reminder} tone="info" /> : null;
};
