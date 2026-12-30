import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useFormLeave } from '@/lib';
import {
  Button,
  Callout,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  useToast,
} from '@mindra-ui';

import { formatCompanyRef } from '../format';
import { useAddEvidenceMutation } from '../hooks';
import { useCompanySaveErrorText } from '../use-company-save-error-text';
import { CompanyEvidenceField } from './company-evidence-field';
import styles from './company.module.css';

import type { ICompanyDetail } from '@finny/shared';

interface IUploadEvidenceDialogProps {
  company: ICompanyDetail;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Lives only while the dialog is open, and the file chosen with it: "Hủy", Esc and another page ask
 * before it is lost (mục 6 dòng 19 g).
 */
const UploadEvidenceContent = ({
  company,
  onClose,
}: Omit<IUploadEvidenceDialogProps, 'isOpen'>) => {
  const { t } = useTranslation(['company', 'common']);
  const { showToast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const leaving = useFormLeave({ isDirty: file !== null, onClose });
  const { mutate, isPending, error, variables } = useAddEvidenceMutation();
  const saveErrorText = useCompanySaveErrorText()(error);

  const handleSave = (): void => {
    if (!file) return;
    mutate(
      { companyId: company.id, evidenceFile: file },
      {
        onSuccess: ({ code }) => {
          onClose();
          showToast(t('toast.evidenceUploaded', { name: file.name, code }));
        },
      },
    );
  };

  return (
    <Dialog open onOpenChange={leaving.requestClose}>
      <DialogHeader>
        <DialogTitle>{t('evidence.uploadTitle')}</DialogTitle>
        <DialogDescription className={styles.wrapText}>
          {t('evidence.uploadDescription', { company: formatCompanyRef(company) })}
        </DialogDescription>
      </DialogHeader>
      {saveErrorText ? (
        <Callout className={styles.wrapText} title={saveErrorText} tone="destructive" />
      ) : null}
      <p className={cn(styles.cardNote, 'mindra-text-xs-regular')}>{t('evidence.uploadNote')}</p>
      <CompanyEvidenceField
        isRequired
        failure={{ error, file: variables?.evidenceFile ?? null }}
        file={file}
        label={t('form.evidence')}
        onChange={setFile}
      />
      <DialogFooter>
        <Button onClick={leaving.requestClose} variant="outline">
          {t('form.cancel')}
        </Button>
        <Button disabled={!file || isPending} onClick={handleSave}>
          {isPending ? t('form.saving') : t('form.save')}
        </Button>
      </DialogFooter>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};

/** "Tải tệp căn cứ" (FIN-01 UC 4.6, edit flow, step 3; Figma 822:12967), over the company page. */
export const UploadEvidenceDialog = ({ isOpen, ...props }: IUploadEvidenceDialogProps) =>
  isOpen ? <UploadEvidenceContent {...props} /> : null;
