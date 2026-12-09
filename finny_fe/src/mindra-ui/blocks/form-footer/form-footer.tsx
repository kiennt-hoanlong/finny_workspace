import { Button, SplitButton } from '../../components';
import { cn } from '../../utils';
import styles from './form-footer.module.css';

import type { ReactNode } from 'react';

export interface IFormFooterLabels {
  cancel: string;
  save: string;
  saveAndNew: string;
  /** Name of the arrow next to "Cất và thêm" and of its menu, when saveAndNewMenu is given. */
  saveAndNewMenu?: string;
}

interface IFormFooterProps {
  labels: IFormFooterLabels;
  onCancel: () => void;
  onSave: () => void;
  onSaveAndNew: () => void;
  /** MenuItem elements of the arrow next to "Cất và thêm" (Desktop); the menu opens upwards. */
  saveAndNewMenu?: ReactNode;
  /** Disables every action while the voucher is being saved. */
  isSaving?: boolean;
  className?: string;
}

/**
 * Figma "Form Footer" (dark bar of voucher forms): Huỷ on the left; Cất and Cất và thêm on the
 * right. On Mobile the three buttons share the width.
 */
export const FormFooter = ({
  labels,
  onCancel,
  onSave,
  onSaveAndNew,
  saveAndNewMenu,
  isSaving = false,
  className,
}: IFormFooterProps) => {
  const hasMenu = Boolean(saveAndNewMenu && labels.saveAndNewMenu);
  return (
    <footer className={cn(styles.footer, className)}>
      <Button disabled={isSaving} onClick={onCancel} variant="outline">
        {labels.cancel}
      </Button>
      <div className={styles.actions}>
        <Button disabled={isSaving} onClick={onSave} variant="outline">
          {labels.save}
        </Button>
        {hasMenu ? (
          <SplitButton
            className={styles.desktopOnly}
            disabled={isSaving}
            menu={saveAndNewMenu}
            menuLabel={labels.saveAndNewMenu ?? ''}
            menuSide="up"
            onClick={onSaveAndNew}
          >
            {labels.saveAndNew}
          </SplitButton>
        ) : null}
        <Button
          className={hasMenu ? styles.mobileOnly : undefined}
          disabled={isSaving}
          onClick={onSaveAndNew}
        >
          {labels.saveAndNew}
        </Button>
      </div>
    </footer>
  );
};
