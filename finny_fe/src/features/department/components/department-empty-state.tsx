import { useTranslation } from 'react-i18next';

import { Button, FileTextIcon } from '@mindra-ui';

import styles from './department.module.css';

interface IDepartmentEmptyStateProps {
  /** The short name of the working company. */
  company: string;
  /** Given when the viewer may add a department: the state then offers the button. */
  onCreate?: () => void;
}

/**
 * A company without any department yet (FIN-01 UC 4.7; Figma 824:15104). The hint Figma draws under
 * the sentence is not in the use case.
 */
export const DepartmentEmptyState = ({ company, onCreate }: IDepartmentEmptyStateProps) => {
  const { t } = useTranslation('department');

  return (
    <div className={styles.emptyState}>
      <FileTextIcon size={24} />
      <p className="mindra-text-sm-semibold">{t('empty', { company })}</p>
      {onCreate ? <Button onClick={onCreate}>{t('action.create')}</Button> : null}
    </div>
  );
};
