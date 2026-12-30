import { EPayrollImportStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import { getPayrollImportState, PARTLY_POSTED } from '../format';

import type { IPayrollImport } from '@finny/shared';

import type { TBadgeVariant } from '@mindra-ui';

import type { TPayrollImportState } from '../format';

/**
 * Colors of design 4.16: grey a draft, green posted, red cancelled. It draws no list with an import
 * posted in part, which is amber as the notice on its page is.
 */
const STATE_VARIANTS: Record<TPayrollImportState, TBadgeVariant> = {
  [EPayrollImportStatus.Draft]: 'secondary',
  [PARTLY_POSTED]: 'warning',
  [EPayrollImportStatus.Posted]: 'success',
  [EPayrollImportStatus.Cancelled]: 'destructive',
};

interface IPayrollImportStatusBadgeProps {
  payrollImport: Pick<IPayrollImport, 'status' | 'draftCount'>;
}

/** Where an import stands: "Nháp", "Đã ghi sổ một phần", "Đã ghi sổ", "Đã hủy". */
export const PayrollImportStatusBadge = ({ payrollImport }: IPayrollImportStatusBadgeProps) => {
  const { t } = useTranslation('payrollImport');
  const state = getPayrollImportState(payrollImport);
  return <Badge variant={STATE_VARIANTS[state]}>{t(`status.${state}`)}</Badge>;
};
