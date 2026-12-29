import { useState } from 'react';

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

/** Lives only while the dialog is open, and what was typed with it. */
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
  ...props
}: Omit<IEditDepartmentDialogProps, 'isOpen'>) => {
  const { t } = useTranslation('department');
  const { data: options, error } = useDepartmentEditOptionsQuery(department.id);
  const removedText = useDepartmentRemovedText()(error);

  // Read once, they stay: reading them again must not take away what was typed.
  if (options)
    return (
      <EditDepartmentForm
        department={department}
        options={options}
        removedText={removedText}
        {...props}
      />
    );
  if (removedText) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{t('form.editTitle', { code: department.code })}</DialogTitle>
        </DialogHeader>
        <Callout className={styles.wrapText} title={removedText} tone="destructive" />
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={props.onClose} type="button" variant="outline">
            {t('form.cancel')}
          </Button>
        </DialogFooter>
      </>
    );
  }
  if (error) throw error;
  return <Skeleton aria-busy="true" className={styles.skeleton} />;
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
