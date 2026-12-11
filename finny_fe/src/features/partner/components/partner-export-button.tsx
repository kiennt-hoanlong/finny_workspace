import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import type { IPartnerExport } from '../use-partner-export';

interface IPartnerExportButtonProps {
  partnerExport: Pick<IPartnerExport, 'start' | 'isExporting'>;
  className?: string;
}

/**
 * "Xuất ra Excel" in the title row of design 4.1, right before "Nhập từ Excel". Disabled while
 * the file is made; the page shows why the last one failed.
 */
export const PartnerExportButton = ({ partnerExport, className }: IPartnerExportButtonProps) => {
  const { t } = useTranslation('partner');
  const { start, isExporting } = partnerExport;

  return (
    <Button className={className} disabled={isExporting} onClick={start} variant="outline">
      {isExporting ? t('list.exporting') : t('list.export')}
    </Button>
  );
};
