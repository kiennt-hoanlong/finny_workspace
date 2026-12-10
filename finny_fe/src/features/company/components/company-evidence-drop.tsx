import { useTranslation } from 'react-i18next';

import { cn, FieldError, UploadIcon } from '@mindra-ui';

import styles from './company.module.css';

/**
 * "Tệp căn cứ" of a company marked "Được kiêm nhiệm" (Figma 739:96454): the empty box and the
 * sentence of S1f under it. Choosing a file waits on where files are kept (plan B8, steps 19 to
 * 21), so the box takes none yet.
 */
export const CompanyEvidenceDrop = ({ error }: { error?: string }) => {
  const { t } = useTranslation('company');

  return (
    <div className={cn(styles.wide, styles.evidenceField)}>
      <p className={cn(styles.fileLabel, styles.required)}>{t('form.evidence')}</p>
      <div className={cn(styles.fileDrop, error && styles.fileDropInvalid)}>
        <UploadIcon aria-hidden="true" />
        <span className="mindra-text-sm-regular">{t('form.evidenceDrop')}</span>
      </div>
      <FieldError>{error}</FieldError>
    </div>
  );
};
