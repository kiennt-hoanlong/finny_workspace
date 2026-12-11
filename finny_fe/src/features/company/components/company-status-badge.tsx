import { ECompanyStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

/**
 * "Đang hoạt động" in green (Figma 739:96211). The design draws no label for an inactive
 * company yet (plan B6), so it has none.
 */
export const CompanyStatusBadge = ({ status }: { status: ECompanyStatus }) => {
  const { t } = useTranslation('company');
  return status === ECompanyStatus.Active ? (
    <Badge variant="success">{t(`status.${status}`)}</Badge>
  ) : null;
};
