import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import { usePartnerImportWorkbook } from '../use-partner-import-workbook';
import styles from './partner-import-template-button.module.css';

/**
 * "Tải tệp mẫu" at the top of design 4.6: the template is built in the browser. A phone has no
 * button, as the design gives it none.
 */
export const PartnerImportTemplateButton = ({ className }: { className?: string }) => {
  const { t } = useTranslation('partner');
  const workbook = usePartnerImportWorkbook();

  return (
    <div className={cn(styles.template, className)}>
      <Button
        disabled={workbook.isSaving}
        variant="outline"
        onClick={() => {
          void workbook.downloadTemplate();
        }}
      >
        {t('import.downloadTemplate')}
      </Button>
      {workbook.errorText ? (
        <p className={cn(styles.error, 'mindra-text-xs-regular')} role="alert">
          {workbook.errorText}
        </p>
      ) : null}
    </div>
  );
};
