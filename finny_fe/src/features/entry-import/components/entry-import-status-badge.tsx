import { EEntryImportStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { TBadgeVariant } from '@mindra-ui';

/** Colors of design 4.17: grey draft, green posted, red cancelled. It draws none for posted in part. */
const STATUS_VARIANTS: Record<EEntryImportStatus, TBadgeVariant> = {
  [EEntryImportStatus.Draft]: 'secondary',
  [EEntryImportStatus.PartlyPosted]: 'warning',
  [EEntryImportStatus.Posted]: 'success',
  [EEntryImportStatus.Cancelled]: 'destructive',
};

/** Status of an import: "Nháp", "Đã ghi sổ một phần", "Đã ghi sổ", "Đã hủy". */
export const EntryImportStatusBadge = ({ status }: { status: EEntryImportStatus }) => {
  const { t } = useTranslation('entryImport');
  return <Badge variant={STATUS_VARIANTS[status]}>{t(`status.${status}`)}</Badge>;
};
