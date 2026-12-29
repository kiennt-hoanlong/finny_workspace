import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { LeaveFormQuestion } from '@/features/approval';
import { pickDrawnFieldErrors, useFormLeave } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  useToast,
} from '@mindra-ui';

import { getCompanyPath } from '../config';
import {
  composeCompanyFieldErrorText,
  CREATE_COMPANY_DRAWN_ERRORS,
  EMPTY_CREATE_COMPANY_FORM,
  getCompanySaveErrorKey,
} from '../format';
import { useCompanyCreateOptionsQuery, useCreateCompanyMutation } from '../hooks';
import { createCompanyFormSchema } from '../schemas';
import styles from './company.module.css';
import { CreateCompanyFields } from './create-company-fields';

import type { TCreateCompanyFormInput, TCreateCompanyFormValues } from '../schemas';

interface ICreateCompanyDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Lives only while the dialog is open, and what was typed with it: "Hủy", Esc and another page ask
 * before it is lost (mục 6 dòng 19 g). A saved company opens on its
 * page with the toast of step 5 (Figma 822:12286).
 */
const CreateCompanyForm = ({ onClose }: Pick<ICreateCompanyDialogProps, 'onClose'>) => {
  const { t } = useTranslation(['company', 'common']);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const form = useForm<TCreateCompanyFormValues, unknown, TCreateCompanyFormInput>({
    resolver: zodResolver(createCompanyFormSchema),
    defaultValues: EMPTY_CREATE_COMPANY_FORM,
  });
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose });
  const options = useCompanyCreateOptionsQuery().data;
  const { mutate, isPending, error, variables } = useCreateCompanyMutation();
  const saveErrorKey = getCompanySaveErrorKey(error);
  const errorText = (field: keyof TCreateCompanyFormInput, label: string): string | undefined =>
    composeCompanyFieldErrorText(t, {
      message: form.formState.errors[field]?.message,
      error,
      field,
      label,
    });

  const handleSave = ({ evidenceFile, ...input }: TCreateCompanyFormInput): void =>
    mutate(
      { input, evidenceFile },
      {
        onSuccess: (saved) => {
          leaving.release();
          onClose();
          showToast(t('toast.created', { code: saved.code }));
          void navigate(getCompanyPath(saved.id));
        },
        onError: (failure) =>
          pickDrawnFieldErrors(failure, CREATE_COMPANY_DRAWN_ERRORS).forEach(({ field, key }) =>
            form.setError(field, { type: 'server', message: key }),
          ),
      },
    );

  return (
    <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
      <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
        <DialogHeader>
          <DialogTitle>{t('form.createTitle')}</DialogTitle>
          <DialogDescription>{t('form.createDescription')}</DialogDescription>
        </DialogHeader>
        {saveErrorKey ? (
          <Callout className={styles.wrapText} title={t(saveErrorKey)} tone="destructive" />
        ) : null}
        <CreateCompanyFields
          errorText={errorText}
          evidenceFailure={{ error, file: variables?.evidenceFile ?? null }}
          form={form}
          options={options}
        />
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={leaving.requestClose} type="button" variant="outline">
            {t('form.cancel')}
          </Button>
          <Button disabled={isPending} type="submit">
            {t('form.save')}
          </Button>
        </DialogFooter>
      </form>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};

/** "Thêm pháp nhân" (FIN-01 UC 4.6, main flow; Figma 822:11754), over the company list. */
export const CreateCompanyDialog = ({ isOpen, onClose }: ICreateCompanyDialogProps) =>
  isOpen ? <CreateCompanyForm onClose={onClose} /> : null;
