import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { showOnScreen } from '@/features/journal';
import { useFocusAfterSend, useHoldEscape } from '@/lib';
import {
  Button,
  Callout,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './cash-flow-form-dialog.module.css';

import type { ComponentProps, ReactNode, SubmitEventHandler } from 'react';

/** 640px for one indicator, 680px for the table of parts, 560px for the rows ticked. */
type TDialogWidth = 'edit' | 'split' | 'bulk';

interface ICashFlowFormDialogProps {
  width: TDialogWidth;
  title: string;
  description?: string;
  /** Why the last "Lưu" was refused, above the fields. */
  refusal: string | null;
  isSaving: boolean;
  onSubmit: SubmitEventHandler<HTMLFormElement>;
  /** "Hủy" and Esc: closes the box, or asks first when something was typed. */
  onCancel: () => void;
  /** MSG-CHUNG-37, asked over the box. */
  question: ComponentProps<typeof LeaveFormQuestion>;
  children: ReactNode;
}

/**
 * The frame of the two forms of "Dòng tiền" (Figma 1665:234292, 1665:234397, 1665:234517): a rule
 * under the title, then "Hủy" and "Lưu" at the bottom right; a phone stacks the buttons. While it
 * saves nothing closes it, as the request cannot be called back.
 */
export const CashFlowFormDialog = ({
  width,
  title,
  description,
  refusal,
  isSaving,
  onSubmit,
  onCancel,
  question,
  children,
}: ICashFlowFormDialogProps) => {
  const { t } = useTranslation('cashFlow');
  useHoldEscape(isSaving);
  useFocusAfterSend(isSaving);

  const handleOpenChange = (): void => {
    if (!isSaving) onCancel();
  };

  return (
    <>
      <Dialog open className={cn(styles.dialog, styles[width])} onOpenChange={handleOpenChange}>
        <DialogHeader className={styles.header}>
          <DialogTitle>{title}</DialogTitle>
          {description === undefined ? null : <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form noValidate onSubmit={onSubmit}>
          <div className={styles.body}>
            {refusal === null ? null : (
              <Callout ref={showOnScreen} title={refusal} tone="destructive" />
            )}
            {children}
          </div>
          <DialogFooter className={styles.footer}>
            <Button disabled={isSaving} onClick={onCancel} type="button" variant="outline">
              {t('form.cancel')}
            </Button>
            <Button disabled={isSaving} type="submit">
              {isSaving ? t('form.saving') : t('form.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...question} />
    </>
  );
};
