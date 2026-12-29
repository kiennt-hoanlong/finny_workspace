import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useFocusAfterSend, useFormLeave, useHoldEscape } from '@/lib';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './partner-bank-account-dialog.module.css';

import type { ReactNode, SubmitEventHandler } from 'react';

interface IPartnerBankAccountDialogFrameProps {
  title: string;
  /** Line under the title, as what "Thêm tài khoản" warns of. Left out, the title stands alone. */
  description?: string;
  /** Why the last save failed, above the fields. */
  notice?: ReactNode;
  /** Something was typed: closing asks first (MSG-CHUNG-37). */
  isDirty: boolean;
  isSaving: boolean;
  onSubmit: SubmitEventHandler<HTMLFormElement>;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Dialog "Thêm tài khoản" of design 4.5 (Figma 192:4318), also used to edit an account: 600px
 * wide, a rule under the title, "Hủy" and "Lưu" at the bottom right. A phone stacks the
 * buttons, "Lưu" on top. While it saves nothing closes it, as the request cannot be called back.
 */
export const PartnerBankAccountDialogFrame = ({
  title,
  description,
  notice,
  isDirty,
  isSaving,
  onSubmit,
  onClose,
  children,
}: IPartnerBankAccountDialogFrameProps) => {
  const { t } = useTranslation('partner');
  const leaving = useFormLeave({ isDirty, onClose });
  useHoldEscape(isSaving);
  useFocusAfterSend(isSaving);

  const handleOpenChange = (): void => {
    if (!isSaving) leaving.requestClose();
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={handleOpenChange}>
        <DialogHeader className={styles.header}>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <form noValidate onSubmit={onSubmit}>
          <div className={styles.body}>
            {notice}
            {children}
          </div>
          <DialogFooter className={styles.footer}>
            <Button
              disabled={isSaving}
              onClick={leaving.requestClose}
              type="button"
              variant="outline"
            >
              {t('form.cancel')}
            </Button>
            <Button disabled={isSaving} type="submit">
              {isSaving ? t('form.saving') : t('form.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
