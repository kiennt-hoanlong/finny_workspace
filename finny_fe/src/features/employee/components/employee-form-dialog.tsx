import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion, ReadGateDialog } from '@/features/approval';
import { getErrorTextKey, useFormLeave, useKeptRead } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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

/** What is typed: "Hủy", Esc and another page ask before it is lost (mục 6 dòng 19 g). */
const EmployeeForm = ({
  employee,
  companyName,
  onClose,
  onSaved,
  options,
}: IEmployeeFormDialogProps & { options: IEmployeeFormOptions }) => {
  const { t } = useTranslation('employee');
  const refusal = useRefusalText({ isForm: true });
  const form = useForm<TEmployeeFormValues, unknown, TEmployeeFormInput>({
    resolver: zodResolver(composeEmployeeFormSchema(employee)),
    defaultValues: toValues(employee),
  });
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose });
  const { save, failure, isPending, forgetFailure } = useEmployeeFormSave(employee, (saved) => {
    // A record added opens on its page: nothing is unsaved any more.
    leaving.release();
    onSaved(saved);
  });
  const messages = readFieldMessages(failure);
  /** The other kind of record has other boxes: what was said of the last save goes. */
  const forgetSentences = (): void => {
    forgetFailure();
    form.clearErrors();
  };

  return (
    <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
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
          <EmployeeFormFields
            employee={employee}
            form={form}
            messages={messages}
            options={options}
          />
          {employee ? <p className={styles.note}>{t('form.keepNumber')}</p> : null}
          {failure && messages.length === 0 ? (
            <Callout title={refusal(failure) ?? ''} tone="destructive" />
          ) : null}
        </div>
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={leaving.requestClose} type="button" variant="outline">
            {t('action.cancel')}
          </Button>
          <Button disabled={isPending} type="submit">
            {isPending ? t('action.saving') : t('action.save')}
          </Button>
        </DialogFooter>
      </form>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};

/**
 * "Thêm nhân viên" (Figma 739:101504) and the edit of a record in the same dialog. The form waits for
 * what it chooses from, which then stays as it was read.
 */
export const EmployeeFormDialog = (props: IEmployeeFormDialogProps) => {
  const { t } = useTranslation(['employee', 'common']);
  const { employee, onClose } = props;
  const options = useKeptRead(useEmployeeFormOptionsQuery(), { isKeptWhenRefused: true });

  if (options.data) return <EmployeeForm {...props} options={options.data} />;
  return (
    <ReadGateDialog
      closeLabel={t('action.cancel')}
      describeError={(error) => t(getErrorTextKey(error), { ns: 'common' })}
      onClose={onClose}
      reads={[options]}
      title={employee ? t('form.editTitle', { code: employee.code }) : t('form.createTitle')}
    />
  );
};
