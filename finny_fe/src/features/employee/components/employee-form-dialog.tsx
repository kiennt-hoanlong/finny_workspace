import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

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

import { readFieldMessages } from '../format';
import {
  useCreateEmployeeMutation,
  useEmployeeFormOptionsQuery,
  useUpdateEmployeeMutation,
} from '../hooks';
import { employeeFormSchema } from '../schemas';
import { EmployeeFormFields } from './employee-form-fields';
import styles from './employee.module.css';
import { useRefusalText } from './use-refusal-text';

import type { IEmployeeDetail, IEmployeeFormOptions } from '@finny/shared';

import type { TEmployeeFormInput, TEmployeeFormValues } from '../schemas';

interface IEmployeeFormDialogProps {
  /** Given for an edit (story question 3): the code is read-only. */
  employee?: IEmployeeDetail;
  companyName: string;
  onClose: () => void;
  onSaved: (saved: IEmployeeDetail) => void;
}

const toValues = (employee?: IEmployeeDetail): TEmployeeFormValues => ({
  code: employee?.code ?? '',
  fullName: employee?.fullName ?? '',
  userId: employee?.user?.id ?? '',
  departmentId: employee?.department.id ?? '',
  jobTitle: employee?.jobTitle ?? '',
  managerId: employee?.manager?.id ?? '',
  citizenId: '',
  personalTaxCode: '',
  socialInsuranceNo: '',
  hireDate: employee?.hireDate ?? '',
});

const EmployeeForm = ({
  employee,
  companyName,
  onClose,
  onSaved,
  options,
}: IEmployeeFormDialogProps & { options: IEmployeeFormOptions }) => {
  const { t } = useTranslation('employee');
  const refusal = useRefusalText();
  const create = useCreateEmployeeMutation();
  const update = useUpdateEmployeeMutation();
  const form = useForm<TEmployeeFormValues, unknown, TEmployeeFormInput>({
    resolver: zodResolver(employeeFormSchema),
    defaultValues: toValues(employee),
  });
  const failure = create.error ?? update.error;
  const messages = readFieldMessages(failure);

  // An edit leaves a personal number left empty as it is stored (IUpdateEmployeeInput).
  const keep = (value: string | null): string | null | undefined => value ?? undefined;
  const handleSave = (input: TEmployeeFormInput): void => {
    if (employee) {
      update.mutate(
        {
          id: employee.id,
          input: {
            fullName: input.fullName,
            userId: input.userId,
            departmentId: input.departmentId,
            jobTitle: input.jobTitle,
            managerId: input.managerId,
            citizenId: keep(input.citizenId),
            personalTaxCode: keep(input.personalTaxCode),
            socialInsuranceNo: keep(input.socialInsuranceNo),
            hireDate: input.hireDate,
            updatedAt: employee.updatedAt,
          },
        },
        { onSuccess: onSaved },
      );
      return;
    }
    create.mutate(
      { input: { ...input, payrollAccount: null, acknowledged: [] }, password: '' },
      { onSuccess: onSaved },
    );
  };

  return (
    <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
      <DialogHeader>
        <DialogTitle>
          {employee ? t('form.editTitle', { code: employee.code }) : t('form.createTitle')}
        </DialogTitle>
        <DialogDescription>{t('form.description', { company: companyName })}</DialogDescription>
      </DialogHeader>
      <div className={styles.dialogBody}>
        <EmployeeFormFields
          form={form}
          isCodeLocked={Boolean(employee)}
          messages={messages}
          options={options}
        />
        {employee ? <p className={styles.note}>{t('form.keepNumber')}</p> : null}
        {failure && messages.length === 0 ? (
          <Callout title={refusal(failure) ?? ''} tone="destructive" />
        ) : null}
      </div>
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onClose} type="button" variant="outline">
          {t('action.cancel')}
        </Button>
        <Button disabled={create.isPending || update.isPending} type="submit">
          {t('action.save')}
        </Button>
      </DialogFooter>
    </form>
  );
};

/** "Thêm nhân viên" (Figma 739:101504) and the edit of a record in the same dialog. */
export const EmployeeFormDialog = ({
  employee,
  companyName,
  onClose,
  onSaved,
}: IEmployeeFormDialogProps) => {
  const { data: options, error } = useEmployeeFormOptionsQuery();
  if (error) throw error;
  return (
    <Dialog open className={styles.dialog} onOpenChange={onClose}>
      {options ? (
        <EmployeeForm
          companyName={companyName}
          employee={employee}
          onClose={onClose}
          onSaved={onSaved}
          options={options}
        />
      ) : (
        <Skeleton aria-busy="true" className={styles.empty} />
      )}
    </Dialog>
  );
};
