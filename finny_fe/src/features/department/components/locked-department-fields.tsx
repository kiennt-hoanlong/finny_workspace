import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Input } from '@mindra-ui';

import { formatDepartmentRef } from '../format';
import { useDepartmentTreeQuery } from '../hooks';
import styles from './department.module.css';

import type { IDepartment } from '@finny/shared';

/**
 * The name, the parent and the head of a department not in use, which are only read (UC 4.7,
 * step 4). The parent comes from the tree: an inactive one is on no list of the form.
 */
export const LockedDepartmentFields = ({ department }: { department: IDepartment }) => {
  const { t } = useTranslation('department');
  const rows = useDepartmentTreeQuery().data?.rows ?? [];
  const parent = rows.find(({ id }) => id === department.parentId);
  const fields = [
    { id: 'name', label: t('form.name'), value: department.name },
    {
      id: 'parent',
      label: t('form.parent'),
      value: parent ? formatDepartmentRef(parent) : '',
    },
    { id: 'head', label: t('form.head'), value: department.head?.name ?? '' },
  ];

  return fields.map(({ id, label, value }) => (
    <Field key={id} className={styles.wide}>
      <FieldLabel htmlFor={`department-${id}`}>{label}</FieldLabel>
      <Input readOnly className={styles.readOnly} id={`department-${id}`} value={value} />
    </Field>
  ));
};
