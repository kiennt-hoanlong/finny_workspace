import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getCompanyShortName, useSessionQuery } from '@/features/auth';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from '@mindra-ui';

import { isHeadWithoutManagerRole, toUpdateDepartmentInput } from '../format';
import { useDepartmentEditOptionsQuery, useUpdateDepartmentMutation } from '../hooks';
import { useDepartmentForm } from '../use-department-form';
import { DepartmentFormFields } from './department-form-fields';
import styles from './department.module.css';

import type { IDepartment, IDepartmentFormOptions } from '@finny/shared';

import type { TDepartmentFormInput } from '../schemas';

interface IEditDepartmentDialogProps {
  department: IDepartment;
  isOpen: boolean;
  onClose: () => void;
}

interface IEditDepartmentFormProps extends Omit<IEditDepartmentDialogProps, 'isOpen'> {
  options: IDepartmentFormOptions;
}

/** Lives only while the dialog is open, and what was typed with it. */
const EditDepartmentForm = ({ department, options, onClose }: IEditDepartmentFormProps) => {
  const { t } = useTranslation('department');
  const activeCompany = useSessionQuery().data?.activeCompany;
  const company = activeCompany ? getCompanyShortName(activeCompany) : '';
  const form = useDepartmentForm(department);
  const { mutate, isPending } = useUpdateDepartmentMutation();
  const head = useWatch({ control: form.control, name: 'headEmployeeId' });

  // The design draws no sentence here: a refused save leaves the dialog as it is (plan B1).
  const handleSave = (input: TDepartmentFormInput): void =>
    mutate(
      { id: department.id, input: toUpdateDepartmentInput(input, department) },
      { onSuccess: onClose },
    );

  return (
    <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
      <DialogHeader>
        <DialogTitle>{t('form.editTitle', { code: department.code })}</DialogTitle>
        <DialogDescription className={styles.wrapText}>
          {t('form.editDescription', { name: department.name, company })}
        </DialogDescription>
      </DialogHeader>
      <DepartmentFormFields
        isCodeLocked
        companyLabel={company}
        form={form}
        options={options}
        headNote={
          isHeadWithoutManagerRole(options, head) ? (
            <Callout title={t('form.headNotManager')} tone="warning">
              {t('form.headNotManagerDetail')}
            </Callout>
          ) : null
        }
      />
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onClose} type="button" variant="outline">
          {t('form.cancel')}
        </Button>
        <Button disabled={isPending} type="submit">
          {t('form.save')}
        </Button>
      </DialogFooter>
    </form>
  );
};

/** The form waits for the departments and people it chooses from. */
const EditDepartmentContent = ({
  department,
  onClose,
}: Omit<IEditDepartmentDialogProps, 'isOpen'>) => {
  const { data: options, error } = useDepartmentEditOptionsQuery(department.id);

  if (error) throw error;
  if (!options) return <Skeleton aria-busy="true" className={styles.skeleton} />;
  return <EditDepartmentForm department={department} onClose={onClose} options={options} />;
};

/**
 * "Sửa phòng ban" (FIN-01 UC 4.7, step 4; Figma 739:97574). The code is read-only. Note 3e shows
 * as soon as the chosen head does not hold the Manager role here; it does not stop the save.
 */
export const EditDepartmentDialog = ({ isOpen, ...props }: IEditDepartmentDialogProps) => (
  <Dialog className={styles.dialog} onOpenChange={props.onClose} open={isOpen}>
    <EditDepartmentContent {...props} />
  </Dialog>
);
