import { EPartnerStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

/** Status of a partner. Green for a partner in use, as in the design; neutral otherwise. */
export const PartnerStatusBadge = ({ status }: { status: EPartnerStatus }) => {
  const { t } = useTranslation('partner');
  return (
    <Badge variant={status === EPartnerStatus.Active ? 'success' : 'secondary'}>
      {t(`status.${status}`)}
    </Badge>
  );
};
