import { useTranslation } from 'react-i18next';

import { Button, Tooltip } from '@mindra-ui';

import styles from './partner-export-button.module.css';

import type { IPartnerExport } from '../use-partner-export';

interface IPartnerExportButtonProps {
  partnerExport: Pick<IPartnerExport, 'start' | 'isExporting' | 'isEmpty'>;
  className?: string;
}

/**
 * "Xuất ra Excel" in the title row of design 4.1, right before "Nhập từ Excel". Disabled while
 * the file is made; the page shows why the last one failed. With no partner under the filters it is
 * dimmed and its tooltip says so (6a).
 */
export const PartnerExportButton = ({ partnerExport, className }: IPartnerExportButtonProps) => {
  const { t } = useTranslation('partner');
  const { start, isExporting, isEmpty } = partnerExport;

  if (isEmpty && !isExporting) {
    return (
      <div className={className}>
        <Tooltip content={t('export.empty')}>
          <Button aria-disabled className={styles.dimmed} variant="outline">
            {t('list.export')}
          </Button>
        </Tooltip>
      </div>
    );
  }

  return (
    <div className={className}>
      <Button disabled={isExporting} onClick={start} variant="outline">
        {isExporting ? t('list.exporting') : t('list.export')}
      </Button>
    </div>
  );
};
