import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion, ReadGateDialog } from '@/features/approval';
import { getCompanyShortName, useSessionQuery } from '@/features/auth';
import { getErrorTextKey, hasErrorCode, useFormLeave, useKeptRead } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { toUpdateDepartmentInput } from '../format';
import {
  useDepartmentEditOptionsQuery,
  useDepartmentToast,
  useUpdateDepartmentMutation,
} from '../hooks';
import { useDepartmentErrors } from '../use-department-errors';
import { useDepartmentForm } from '../use-department-form';
import { useDepartmentRemovedText } from '../use-department-removed-text';
import { DepartmentFormFields } from './department-form-fields';
import styles from './department.module.css';
import { HeadNotManagerNote } from './head-not-manager-note';

import type { IDepartment, IDepartmentFormOptions } from '@finny/shared';

import type { TDepartmentFormInput } from '../schemas';

interface IEditDepartmentDialogProps {
  department: IDepartment;
  isOpen: boolean;
  onClose: () => void;
  /** Its parent may have changed: the tree shows where it is now. */
  onSaved: (id: string) => void;
}

interface IEditDepartmentFormProps extends Omit<IEditDepartmentDialogProps, 'isOpen'> {
  options: IDepartmentFormOptions;
  /** MSG-CHUNG-10, learnt by reading the options again behind the form. */
  removedText: string | undefined;
}

/**
 * Lives only while the dialog is open, and what was typed with it: "Hủy", Esc and another page ask
 * before it is lost (mục 6 dòng 19 g).
 */
const EditDepartmentForm = ({
  department,
  options,
  removedText,
  onClose,
  onSaved,
}: IEditDepartmentFormProps) => {
  const { t } = useTranslation(['department', 'common']);
  const activeCompany = useSessionQuery().data?.activeCompany;
  const company = activeCompany ? getCompanyShortName(activeCompany) : '';
  // What the form opened on, whatever the page reads again behind it: a save is refused when the
  // department has been saved since.
  const [opened] = useState(department);
  const form = useDepartmentForm(opened);
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose });
  const { mutate, isPending, error } = useUpdateDepartmentMutation();
  const { showSaved } = useDepartmentToast();
  const head = useWatch({ control: form.control, name: 'headEmployeeId' });
  const refusals = useDepartmentErrors(form, error);
  const refusedText = refusals.saveErrorText ?? removedText;

  // Saved: a toast names the department (Figma 824:14157). Refused: the sentences of UC 4.7.
  const handleSave = (input: TDepartmentFormInput): void =>
    mutate(
      { id: opened.id, input: toUpdateDepartmentInput(input, opened) },
      {
        onSuccess: (saved) => {
          onClose();
          onSaved(saved.id);
          showSaved(saved);
        },
        onError: refusals.applyRefusal,
      },
    );

  return (
    <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
      <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
        <DialogHeader>
          <DialogTitle>{t('form.editTitle', { code: department.code })}</DialogTitle>
          <DialogDescription className={styles.wrapText}>
            {t('form.editDescription', { name: department.name, company })}
          </DialogDescription>
        </DialogHeader>
        {refusedText ? (
          <Callout className={styles.wrapText} title={refusedText} tone="destructive" />
        ) : null}
        <DepartmentFormFields
          isCodeLocked
          companyLabel={company}
          department={opened}
          errorText={refusals.errorText}
          form={form}
          headNote={<HeadNotManagerNote headEmployeeId={head} options={options} />}
          options={options}
        />
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={leaving.requestClose} type="button" variant="outline">
            {t('form.cancel')}
          </Button>
          <Button disabled={isPending} type="submit">
            {isPending ? t('form.saving') : t('form.save')}
          </Button>
        </DialogFooter>
      </form>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};

/** The form waits for the departments and people it chooses from, which then stay as they were read. */
const EditDepartmentContent = ({
  department,
  ...props
}: Omit<IEditDepartmentDialogProps, 'isOpen'>) => {
  const { t } = useTranslation(['department', 'common']);
  const query = useDepartmentEditOptionsQuery(department.id);
  // Read once, they stay: reading them again must not take away what was typed.
  const options = useKeptRead(query, {
    isKeptWhenRefused: true,
    isToldByScreen: (error) => hasErrorCode(error, EApiErrorCode.DepartmentRemoved),
  });
  const removedText = useDepartmentRemovedText()(query.error);
  const title = t('form.editTitle', { code: department.code });

  if (options.data)
    return (
      <EditDepartmentForm
        department={department}
        options={options.data}
        removedText={removedText}
        {...props}
      />
    );
  // Gone for good: there is nothing to read again.
  if (removedText) {
    return (
      <Dialog open className={styles.dialog} onOpenChange={props.onClose}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <Callout className={styles.wrapText} title={removedText} tone="destructive" />
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={props.onClose} type="button" variant="outline">
            {t('form.cancel')}
          </Button>
        </DialogFooter>
      </Dialog>
    );
  }
  return (
    <ReadGateDialog
      closeLabel={t('form.cancel')}
      describeError={(error) => t(getErrorTextKey(error), { ns: 'common' })}
      onClose={props.onClose}
      reads={[options]}
      title={title}
    />
  );
};

/**
 * "Sửa phòng ban" (FIN-01 UC 4.7, step 4; Figma 739:97574). The code is read-only. Note 3e shows
 * as soon as the chosen head does not hold the Manager role here; it does not stop the save.
 */
export const EditDepartmentDialog = ({ isOpen, ...props }: IEditDepartmentDialogProps) =>
  isOpen ? <EditDepartmentContent {...props} /> : null;
