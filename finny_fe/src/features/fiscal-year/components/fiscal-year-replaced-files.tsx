import { useTranslation } from 'react-i18next';

import { Badge, cn, FileTextIcon } from '@mindra-ui';

import { composeReplacedFileUrl } from '../config';
import styles from './fiscal-year.module.css';

import type { IFiscalYearDetail } from '@finny/shared';

interface IFiscalYearReplacedFilesProps {
  year: IFiscalYearDetail;
  className?: string;
}

/** QT-87 c: the statements files a confirmed change replaced, kept with "Đã thay", downloadable. */
export const FiscalYearReplacedFiles = ({ year, className }: IFiscalYearReplacedFilesProps) => {
  const { t } = useTranslation('fiscalYear');

  return (
    <ul className={cn(styles.replacedFiles, className)}>
      {year.replacedFsFiles.map((file) => (
        <li key={file.id} className={styles.fileBox}>
          <FileTextIcon className={styles.fileIcon} />
          <a
            className={cn(styles.fileName, styles.fileLink, 'mindra-text-sm-regular')}
            download={file.fileName}
            href={composeReplacedFileUrl(year.id, file.id)}
            title={file.fileName}
          >
            {file.fileName}
          </a>
          <Badge variant="secondary">{t('issueDate.replaced')}</Badge>
        </li>
      ))}
    </ul>
  );
};
