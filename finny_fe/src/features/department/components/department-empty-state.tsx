import { useTranslation } from 'react-i18next';

import { Button, cn, FileTextIcon } from '@mindra-ui';

import styles from './department.module.css';

interface IDepartmentEmptyStateProps {
  /** Given when the viewer may add a department: the state then offers the button. */
  onCreate?: () => void;
}

/** A company without any department yet (FIN-01 UC 4.7; Figma 824:15104). */
export const DepartmentEmptyState = ({ onCreate }: IDepartmentEmptyStateProps) => {
  const { t } = useTranslation('department');

  return (
    <div className={styles.emptyState}>
      <FileTextIcon size={24} />
      <p className="mindra-text-sm-semibold">{t('empty.title')}</p>
      <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>{t('empty.hint')}</p>
      {onCreate ? <Button onClick={onCreate}>{t('action.create')}</Button> : null}
    </div>
  );
};
