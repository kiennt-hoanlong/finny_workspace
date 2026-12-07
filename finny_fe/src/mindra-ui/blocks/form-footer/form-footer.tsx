import { Button, SplitButton } from '../../components';
import { cn } from '../../utils';
import styles from './form-footer.module.css';

export interface IFormFooterLabels {
  cancel: string;
  save: string;
  saveAndNew: string;
  /** Name of the arrow next to "Cất và thêm", when onSaveAndNewMenu is given. */
  saveAndNewMenu?: string;
}

interface IFormFooterProps {
  labels: IFormFooterLabels;
  onCancel: () => void;
  onSave: () => void;
  onSaveAndNew: () => void;
  /** Arrow of "Cất và thêm" (Desktop): the caller opens its own menu. */
  onSaveAndNewMenu?: () => void;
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
  onSaveAndNewMenu,
  isSaving = false,
  className,
}: IFormFooterProps) => {
  const hasMenu = Boolean(onSaveAndNewMenu && labels.saveAndNewMenu);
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
            menuLabel={labels.saveAndNewMenu ?? ''}
            onClick={onSaveAndNew}
            onMenuClick={onSaveAndNewMenu}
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
