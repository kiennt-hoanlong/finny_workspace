import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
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

import type { useFormLeave } from '@/lib';

interface IPartnerBankAccountDialogFrameProps {
  title: string;
  /** Line under the title, as what "Thêm tài khoản" warns of. Left out, the title stands alone. */
  description?: string;
  /** Why the last save failed, above the fields. */
  notice?: ReactNode;
  isSaving: boolean;
  onSubmit: SubmitEventHandler<HTMLFormElement>;
  /** The ways out of the form: "Hủy" and Escape ask once something was typed. */
  leaving: ReturnType<typeof useFormLeave>;
  children: ReactNode;
}

/**
 * Dialog "Thêm tài khoản" of design 4.5 (Figma 192:4318), also used to edit an account: 600px
 * wide, a rule under the title, "Hủy" and "Lưu" at the bottom right. A phone stacks the
 * buttons, "Lưu" on top.
 */
export const PartnerBankAccountDialogFrame = ({
  title,
  description,
  notice,
  isSaving,
  onSubmit,
  leaving,
  children,
}: IPartnerBankAccountDialogFrameProps) => {
  const { t } = useTranslation('partner');

  return (
    <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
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
          <Button onClick={leaving.requestClose} type="button" variant="outline">
            {t('form.cancel')}
          </Button>
          <Button disabled={isSaving} type="submit">
            {isSaving ? t('form.saving') : t('form.save')}
          </Button>
        </DialogFooter>
      </form>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};
