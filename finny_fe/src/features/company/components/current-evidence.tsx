import { useTranslation } from 'react-i18next';

import { cn, FileTextIcon } from '@mindra-ui';

import styles from './company.module.css';

import type { IDualRoleEvidence } from '@finny/shared';

/**
 * "Tệp căn cứ" of "Sửa pháp nhân" (Figma 822:11920): the file in use. A new file
 * takes its place and this one is kept (QT-36c g), so it is not removed here.
 */
export const CurrentEvidence = ({ evidence }: { evidence: IDualRoleEvidence }) => {
  const { t } = useTranslation('company');

  return (
    <div className={cn(styles.wide, styles.evidenceField)}>
      <p className={styles.fileLabel}>{t('form.evidence')}</p>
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
