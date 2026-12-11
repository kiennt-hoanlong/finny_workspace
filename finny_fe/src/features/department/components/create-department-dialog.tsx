import { useTranslation } from 'react-i18next';

import { formatCompanyShortLabel, getCompanyShortName, useSessionQuery } from '@/features/auth';
import { pickDrawnFieldErrors } from '@/lib';
import { Button, cn, Dialog, DialogFooter, DialogHeader, DialogTitle, Skeleton } from '@mindra-ui';

import { CREATE_DEPARTMENT_DRAWN_ERRORS } from '../format';
import { useCreateDepartmentMutation, useDepartmentCreateOptionsQuery } from '../hooks';
import { useDepartmentForm } from '../use-department-form';
import { DepartmentFormFields } from './department-form-fields';
import styles from './department.module.css';

import type { IDepartmentFormOptions } from '@finny/shared';

import type { TDepartmentFormInput } from '../schemas';

interface ICreateDepartmentDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Lives only while the dialog is open, and what was typed with it. */
const CreateDepartmentForm = ({
  options,
  onClose,
}: Pick<ICreateDepartmentDialogProps, 'onClose'> & { options: IDepartmentFormOptions }) => {
  const { t } = useTranslation('department');
  const company = useSessionQuery().data?.activeCompany;
  const form = useDepartmentForm();
  const { mutate, isPending } = useCreateDepartmentMutation();

  // Only 3b has a sentence; for any other refusal the dialog stays as it is (plan B1).
  const handleSave = (input: TDepartmentFormInput): void =>
    mutate(input, {
      onSuccess: onClose,
      onError: (failure) =>
        pickDrawnFieldErrors(failure, CREATE_DEPARTMENT_DRAWN_ERRORS).forEach(({ field, key }) =>
          form.setError(field, { type: 'server', message: key }),
        ),
    });

  return (
    <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
      <DialogHeader>
        <DialogTitle>{t('form.createTitle')}</DialogTitle>
      </DialogHeader>
      <DepartmentFormFields
        companyLabel={company ? formatCompanyShortLabel(company) : ''}
        form={form}
        isCodeLocked={false}
        options={options}
        headNote={
          <p className={cn(styles.hint, 'mindra-text-xs-regular')}>
            {t('form.headHint', { company: company ? getCompanyShortName(company) : '' })}
          </p>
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
const CreateDepartmentContent = ({ onClose }: Pick<ICreateDepartmentDialogProps, 'onClose'>) => {
  const { data: options, error } = useDepartmentCreateOptionsQuery();

  if (error) throw error;
  if (!options) return <Skeleton aria-busy="true" className={styles.skeleton} />;
  return <CreateDepartmentForm onClose={onClose} options={options} />;
};

/**
 * "Thêm phòng ban" (FIN-01 UC 4.7, steps 2 and 3; Figma 736:295173, tablet 736:295490, phone
 * 736:295758). Note 3e has no design in this dialog and is not shown.
 */
export const CreateDepartmentDialog = ({ isOpen, onClose }: ICreateDepartmentDialogProps) => (
  <Dialog className={styles.dialog} onOpenChange={onClose} open={isOpen}>
    <CreateDepartmentContent onClose={onClose} />
  </Dialog>
);
