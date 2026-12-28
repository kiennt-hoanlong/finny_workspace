import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { formatCompanyShortLabel, getCompanyShortName, useSessionQuery } from '@/features/auth';
import {
  Button,
  Callout,
  cn,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from '@mindra-ui';

import {
  useCreateDepartmentMutation,
  useDepartmentCreateOptionsQuery,
  useDepartmentToast,
} from '../hooks';
import { useDepartmentErrors } from '../use-department-errors';
import { useDepartmentForm } from '../use-department-form';
import { DepartmentFormFields } from './department-form-fields';
import styles from './department.module.css';
import { HeadNotManagerNote } from './head-not-manager-note';

import type { IDepartmentFormOptions } from '@finny/shared';

import type { TDepartmentFormInput } from '../schemas';

interface ICreateDepartmentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** The tree shows the new department, which is not selected. */
  onSaved: (id: string) => void;
}

/** Lives only while the dialog is open, and what was typed with it. */
const CreateDepartmentForm = ({
  options,
  onClose,
  onSaved,
}: Omit<ICreateDepartmentDialogProps, 'isOpen'> & { options: IDepartmentFormOptions }) => {
  const { t } = useTranslation(['department', 'common']);
  const company = useSessionQuery().data?.activeCompany;
  const form = useDepartmentForm();
  const { mutate, isPending, error } = useCreateDepartmentMutation();
  const { showDone } = useDepartmentToast();
  const refusals = useDepartmentErrors(form, error);
  const head = useWatch({ control: form.control, name: 'headEmployeeId' });

  const handleSave = (input: TDepartmentFormInput): void =>
    mutate(input, {
      onSuccess: (created) => {
        onClose();
        onSaved(created.id);
        showDone('toast.saved', created);
      },
      onError: refusals.applyRefusal,
    });

  return (
    <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
      <DialogHeader>
        <DialogTitle>{t('form.createTitle')}</DialogTitle>
      </DialogHeader>
      {refusals.saveErrorKey ? (
        <Callout className={styles.wrapText} title={t(refusals.saveErrorKey)} tone="destructive" />
      ) : null}
      <DepartmentFormFields
        companyLabel={company ? formatCompanyShortLabel(company) : ''}
        errorText={refusals.errorText}
        form={form}
        isCodeLocked={false}
        options={options}
        headNote={
          <>
            <p className={cn(styles.hint, 'mindra-text-xs-regular')}>
              {t('form.headHint', { company: company ? getCompanyShortName(company) : '' })}
            </p>
            <HeadNotManagerNote headEmployeeId={head} options={options} />
          </>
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
const CreateDepartmentContent = (props: Omit<ICreateDepartmentDialogProps, 'isOpen'>) => {
  const { data: options, error } = useDepartmentCreateOptionsQuery();

  if (error) throw error;
  if (!options) return <Skeleton aria-busy="true" className={styles.skeleton} />;
  return <CreateDepartmentForm {...props} options={options} />;
};

/**
 * "Thêm phòng ban" (FIN-01 UC 4.7, steps 2 and 3; Figma 736:295173). Note 3e shows as in the
 * edit dialog (739:97574).
 */
export const CreateDepartmentDialog = ({ isOpen, ...props }: ICreateDepartmentDialogProps) => (
  <Dialog className={styles.dialog} onOpenChange={props.onClose} open={isOpen}>
    <CreateDepartmentContent {...props} />
  </Dialog>
);
