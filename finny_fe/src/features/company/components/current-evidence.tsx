import { useTranslation } from 'react-i18next';

import { cn, FileTextIcon } from '@mindra-ui';

import { formatFileSize, getFileTypeLabel } from '../format';
import styles from './company.module.css';

import type { IDualRoleEvidence } from '@finny/shared';

/**
 * The evidence file in use, under the mark of "Sửa pháp nhân" (Figma 736:265657). New files are
 * uploaded on the company page, as the line says.
 */
export const CurrentEvidence = ({ evidence }: { evidence: IDualRoleEvidence }) => {
  const { t } = useTranslation('company');

  return (
    <div className={cn(styles.wide, styles.evidence)}>
      <FileTextIcon aria-hidden="true" />
      <div className={styles.evidenceText}>
        <span className="mindra-text-sm-medium">{evidence.fileName}</span>
        <span className={cn(styles.evidenceNote, 'mindra-text-xs-regular')}>
          {t('form.evidenceInUse', {
            type: getFileTypeLabel(evidence.fileName),
            size: formatFileSize(evidence.sizeBytes),
          })}
        </span>
      </div>
    </div>
  );
};
