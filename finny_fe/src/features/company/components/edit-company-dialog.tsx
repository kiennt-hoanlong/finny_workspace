import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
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

/** Lives only while the dialog is open, and what was typed with it. */
const EditCompanyForm = ({ company, options, onClose }: IEditCompanyFormProps) => {
  const { t } = useTranslation('company');
  const edit = useEditCompany(company, onClose);

  return (
    <form noValidate className={styles.dialogForm} onSubmit={edit.save}>
      <DialogHeader>
        <DialogTitle>{t('form.editTitle', { code: company.code })}</DialogTitle>
        <DialogDescription className={styles.wrapText}>{company.name}</DialogDescription>
      </DialogHeader>
      <EditCompanyFields company={company} edit={edit} options={options} />
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onClose} type="button" variant="outline">
          {t('form.cancel')}
        </Button>
        <Button disabled={edit.isSaving} type="submit">
          {t('form.save')}
        </Button>
      </DialogFooter>
    </form>
  );
};

/** The form waits for the people and companies it chooses from. */
const EditCompanyContent = ({ company, onClose }: Omit<IEditCompanyDialogProps, 'isOpen'>) => {
  const { data: options, error } = useCompanyEditOptionsQuery(company.id);

  if (error) throw error;
  if (!options) return <Skeleton aria-busy="true" className={styles.dialogSkeleton} />;
  return <EditCompanyForm company={company} onClose={onClose} options={options} />;
};

/**
 * "Sửa pháp nhân" (FIN-01 UC 4.6, edit flow; Figma 736:265657, tablet 736:266001, phone
 * 736:266284), over the company page. The root company gets the same dialog: its parent list is
 * empty (plan B7).
 */
export const EditCompanyDialog = ({ isOpen, ...props }: IEditCompanyDialogProps) => (
  <Dialog className={styles.dialog} onOpenChange={props.onClose} open={isOpen}>
    <EditCompanyContent {...props} />
  </Dialog>
);
