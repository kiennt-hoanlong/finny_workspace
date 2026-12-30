import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useFocusAfterSend, useFormLeave, useHoldEscape } from '@/lib';
import {
  Button,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './partner-form-dialog.module.css';

import type { ReactNode, SubmitEventHandler } from 'react';

interface IPartnerFormDialogFrameProps {
  title: string;
  /** Line under the title, as what "Thêm tài khoản" warns of. Left out, the title stands alone. */
  description?: string;
  /** Why the last save failed, above the fields. */
  notice?: ReactNode;
  /**
   * `false` while a question of the save takes the place of the dialog. What was typed is then
   * still unsaved: leaving the page asks about it.
   */
  isOpen?: boolean;
  /** Something was typed: closing asks first (MSG-CHUNG-37). */
  isDirty: boolean;
  isSaving: boolean;
  /** The button that saves, "Lưu" when left out, and what it says while the request runs. */
  submitLabel?: string;
  submittingLabel?: string;
  /** There is nothing to save yet, or saving again could only be refused as the last time. */
  isSubmitDisabled?: boolean;
  /** 560px, as "Thêm tệp" of FIN-21 is drawn (Figma 1665:294705). */
  isNarrow?: boolean;
  onSubmit: SubmitEventHandler<HTMLFormElement>;
  onClose: () => void;
  children: ReactNode;
}

/**
 * A dialog that holds a form of the partner directory, as "Thêm tài khoản" of design 4.5 (Figma
 * 192:4318) and "Thêm đối tác" of design 4.4 (Figma 383:23740): 600px wide, a rule under the
 * title, "Hủy" and the button that saves at the bottom right. A phone stacks the buttons, "Hủy"
 * at the bottom. While it saves nothing closes it, as the request cannot be called back.
 */
export const PartnerFormDialogFrame = ({
  title,
  description,
  notice,
  isOpen = true,
  isDirty,
  isSaving,
  submitLabel,
  submittingLabel,
  isSubmitDisabled = false,
  isNarrow = false,
  onSubmit,
  onClose,
  children,
}: IPartnerFormDialogFrameProps) => {
  const { t } = useTranslation('partner');
  const leaving = useFormLeave({ isDirty, onClose });
  useHoldEscape(isSaving);
  useFocusAfterSend(isSaving);

  const handleOpenChange = (): void => {
    if (!isSaving) leaving.requestClose();
  };

  return (
    <>
      <Dialog
        className={cn(styles.dialog, isNarrow && styles.narrow)}
        onOpenChange={handleOpenChange}
        open={isOpen}
      >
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
            <Button disabled={isSaving || isSubmitDisabled} type="submit">
              {isSaving ? (submittingLabel ?? t('form.saving')) : (submitLabel ?? t('form.save'))}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
