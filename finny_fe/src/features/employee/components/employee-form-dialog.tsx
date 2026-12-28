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
import { useEmployeeFormOptionsQuery } from '../hooks';
import { composeEmployeeFormSchema } from '../schemas';
import { EmployeeFormFields } from './employee-form-fields';
import styles from './employee.module.css';
import { PriorLeaverToggle } from './prior-leaver-toggle';
import { useEmployeeFormSave } from './use-employee-form-save';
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
  isPriorLeaver: false,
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
  resignationDate: '',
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
  const { save, failure, isPending, forgetFailure } = useEmployeeFormSave(employee, onSaved);
  const form = useForm<TEmployeeFormValues, unknown, TEmployeeFormInput>({
    resolver: zodResolver(composeEmployeeFormSchema(employee)),
    defaultValues: toValues(employee),
  });
  const messages = readFieldMessages(failure);
  /** The other kind of record has other boxes: what was said of the last save goes. */
  const forgetSentences = (): void => {
    forgetFailure();
    form.clearErrors();
  };

  return (
    <form
      noValidate
      className={styles.dialogForm}
      onSubmit={form.handleSubmit(save, forgetFailure)}
    >
      <DialogHeader>
        <DialogTitle>
          {employee ? t('form.editTitle', { code: employee.code }) : t('form.createTitle')}
        </DialogTitle>
        <DialogDescription>{t('form.description', { company: companyName })}</DialogDescription>
      </DialogHeader>
      <div className={styles.dialogBody}>
        {employee ? null : (
          <PriorLeaverToggle form={form} isDisabled={isPending} onChanged={forgetSentences} />
        )}
        <EmployeeFormFields employee={employee} form={form} messages={messages} options={options} />
        {employee ? <p className={styles.note}>{t('form.keepNumber')}</p> : null}
        {failure && messages.length === 0 ? (
          <Callout title={refusal(failure) ?? ''} tone="destructive" />
        ) : null}
      </div>
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onClose} type="button" variant="outline">
          {t('action.cancel')}
        </Button>
        <Button disabled={isPending} type="submit">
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
