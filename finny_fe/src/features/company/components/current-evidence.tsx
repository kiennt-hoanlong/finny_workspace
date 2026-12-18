import { useTranslation } from 'react-i18next';

import { cn, FileTextIcon } from '@mindra-ui';

import styles from './company.module.css';

import type { IDualRoleEvidence } from '@finny/shared';

/**
 * "Tệp căn cứ" of "Sửa pháp nhân" (Figma 822:11920): the file in use. A new file is uploaded on
 * the company page and the old one is kept (QT-36c g), so the file is not removed here.
 */
export const CurrentEvidence = ({ evidence }: { evidence: IDualRoleEvidence }) => {
  const { t } = useTranslation('company');

  return (
    <div className={cn(styles.wide, styles.evidenceField)}>
      <p className={cn(styles.fileLabel, styles.required)}>{t('form.evidence')}</p>
      <div className={styles.evidence}>
        <FileTextIcon aria-hidden="true" />
        <span className={cn(styles.evidenceText, 'mindra-text-sm-regular')}>
          {evidence.fileName}
        </span>
      </div>
      <p className={cn(styles.evidenceNote, 'mindra-text-xs-regular')}>
        {t('form.evidenceCurrent')}
      </p>
    </div>
  );
};
