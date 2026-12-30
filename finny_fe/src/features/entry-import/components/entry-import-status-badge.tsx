import { EEntryImportStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/** Colors of design 4.17 (v0.5.0): amber while something is left to post, green once nothing is. */
const STATUS_VARIANTS: Record<EEntryImportStatus, TBadgeVariant> = {
  [EEntryImportStatus.Draft]: 'warning',
  [EEntryImportStatus.PartlyPosted]: 'warning',
  [EEntryImportStatus.Posted]: 'success',
  [EEntryImportStatus.Cancelled]: 'secondary',
};

/** Status of an import: "Nháp", "Đã ghi sổ một phần", "Đã ghi sổ", "Đã hủy". */
export const EntryImportStatusBadge = ({ status }: { status: EEntryImportStatus }) => {
  const { t } = useTranslation('entryImport');
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`status.${status}`)}</Badge>;
};
