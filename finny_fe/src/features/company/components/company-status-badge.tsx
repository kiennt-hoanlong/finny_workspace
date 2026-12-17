import { ECompanyStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

/** "Đang hoạt động" in green, "Ngừng hoạt động" in grey (Figma 822:11343, 823:12350). */
export const CompanyStatusBadge = ({ status }: { status: ECompanyStatus }) => {
  const { t } = useTranslation('company');
  return (
    <Badge variant={status === ECompanyStatus.Active ? 'success' : 'secondary'}>
      {t(`status.${status}`)}
    </Badge>
  );
};
