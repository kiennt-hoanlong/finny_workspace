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

import { useCompanyEditOptionsQuery } from '../hooks';
import { useEditCompany } from '../use-edit-company';
import styles from './company.module.css';
import { EditCompanyFields } from './edit-company-fields';

import type { ICompanyDetail, ICompanyEditOptions } from '@finny/shared';

interface IEditCompanyDialogProps {
  company: ICompanyDetail;
  isOpen: boolean;
  onClose: () => void;
}

interface IEditCompanyFormProps extends Omit<IEditCompanyDialogProps, 'isOpen'> {
  options: ICompanyEditOptions;
}

/**
 * Lives only while the dialog is open, and what was typed with it: "Hủy", Esc and another page ask
 * before it is lost (mục 6 dòng 19 g).
 */
const EditCompanyForm = ({ company, options, onClose }: IEditCompanyFormProps) => {
  const { t } = useTranslation(['company', 'common']);
  const edit = useEditCompany(company, onClose);
  const leaving = useFormLeave({ isDirty: edit.form.formState.isDirty, onClose });

  return (
    <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
      <form noValidate className={styles.dialogForm} onSubmit={edit.save}>
        <DialogHeader>
          <DialogTitle>{t('form.editTitle', { code: company.code })}</DialogTitle>
          <DialogDescription className={styles.wrapText}>
            {t('form.editDescription', { name: company.name })}
          </DialogDescription>
        </DialogHeader>
        {edit.saveErrorKey ? (
          <Callout className={styles.wrapText} title={t(edit.saveErrorKey)} tone="destructive" />
        ) : null}
        <EditCompanyFields company={company} edit={edit} options={options} />
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={leaving.requestClose} type="button" variant="outline">
            {t('form.cancel')}
          </Button>
          <Button disabled={edit.isSaving} type="submit">
            {edit.isSaving ? t('form.saving') : t('form.save')}
          </Button>
        </DialogFooter>
      </form>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};

/** The form waits for the people and companies it chooses from, which then stay as they were read. */
const EditCompanyContent = ({ company, onClose }: Omit<IEditCompanyDialogProps, 'isOpen'>) => {
  const { t } = useTranslation(['company', 'common']);
  const options = useKeptRead(useCompanyEditOptionsQuery(company.id), { isKeptWhenRefused: true });

  if (options.data) {
    return <EditCompanyForm company={company} onClose={onClose} options={options.data} />;
  }
  return (
    <ReadGateDialog
      closeLabel={t('form.cancel')}
      describeError={(error) => t(getErrorTextKey(error), { ns: 'common' })}
      onClose={onClose}
      reads={[options]}
      title={t('form.editTitle', { code: company.code })}
    />
  );
};

/**
 * "Sửa pháp nhân" (FIN-01 UC 4.6, edit flow; Figma 822:11920), over the company page. For the
 * root company the parent and the ratio are locked (4c, QT-15 a).
 */
export const EditCompanyDialog = ({ isOpen, ...props }: IEditCompanyDialogProps) =>
  isOpen ? <EditCompanyContent {...props} /> : null;
