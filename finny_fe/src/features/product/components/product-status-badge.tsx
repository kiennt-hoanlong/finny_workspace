import { EProductStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

export const ProductStatusBadge = ({ status }: { status: EProductStatus }) => {
  const { t } = useTranslation(['product']);
  return (
    <Badge variant={status === EProductStatus.Active ? 'success' : 'secondary'}>
      {t(`status.${status}`)}
    </Badge>
  );
};
