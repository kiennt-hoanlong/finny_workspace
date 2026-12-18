import { EPayrollImportStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/** Colors of design 4.16: green posted, red cancelled. Not posted yet is grey, which it leaves out. */
const STATUS_VARIANTS: Record<EPayrollImportStatus, TBadgeVariant> = {
  [EPayrollImportStatus.Draft]: 'secondary',
  [EPayrollImportStatus.Posted]: 'success',
  [EPayrollImportStatus.Cancelled]: 'destructive',
};

/** Status of an import: "Chưa ghi sổ", "Đã ghi sổ", "Đã hủy". */
export const PayrollImportStatusBadge = ({ status }: { status: EPayrollImportStatus }) => {
  const { t } = useTranslation('payrollImport');
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`status.${status}`)}</Badge>;
};
