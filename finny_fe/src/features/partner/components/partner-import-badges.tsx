import { EPartnerImportRowResult, EPartnerImportStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/** Colors of design 4.6: green done, red failed, blue running. */
const STATUS_VARIANTS: Record<EPartnerImportStatus, TBadgeVariant> = {
  [EPartnerImportStatus.Pending]: 'secondary',
  [EPartnerImportStatus.Processing]: 'info',
  [EPartnerImportStatus.Completed]: 'success',
  [EPartnerImportStatus.Failed]: 'destructive',
};

/** Colors of design 4.6: red error, grey skipped, orange awaiting a choice. */
const RESULT_VARIANTS: Record<EPartnerImportRowResult, TBadgeVariant> = {
  [EPartnerImportRowResult.Imported]: 'success',
  [EPartnerImportRowResult.Error]: 'destructive',
  [EPartnerImportRowResult.Skipped]: 'secondary',
  [EPartnerImportRowResult.Pending]: 'warning',
};

/** Status of an import: "Hoàn tất", "Thất bại", "Đang xử lý". */
export const PartnerImportStatusBadge = ({ status }: { status: EPartnerImportStatus }) => {
  const { t } = useTranslation('partner');
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`import.status.${status}`)}</Badge>;
};

/** Result of one row: "Lỗi", "Bỏ qua", "Chờ chọn". */
export const PartnerImportResultBadge = ({ result }: { result: EPartnerImportRowResult }) => {
  const { t } = useTranslation('partner');
  return <Badge variant={RESULT_VARIANTS[result]}>{t(`import.rows.result.${result}`)}</Badge>;
};
