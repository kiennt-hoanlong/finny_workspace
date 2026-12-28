import { useId } from 'react';

import { cn } from '../../utils';
import { DialogContext, useDialogContext } from './dialog-context';
import styles from './dialog.module.css';
import { useModal } from './use-modal';

import type { ComponentProps, SyntheticEvent } from 'react';

type TDialogProps = Omit<ComponentProps<'dialog'>, 'open'> & {
  open: boolean;
  /** Called with `false` on Escape; the caller closes the dialog by setting `open`. */
  onOpenChange: (open: boolean) => void;
};

/** Figma "Dialog": modal with header (title, description), content and footer actions. */
export const Dialog = ({ open, onOpenChange, className, children, ...props }: TDialogProps) => {
  const titleId = useId();
  const descriptionId = useId();
  const modalRef = useModal(open, () => onOpenChange(false));

  if (!open) return null;

  // Any other way the browser asks to close, such as the Back gesture of Android.
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    // React passes a nested dialog's cancel up the tree; Escape there is not meant for this one.
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    onOpenChange(false);
  };

  return (
    <DialogContext value={{ titleId, descriptionId }}>
      <dialog
        ref={modalRef}
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        className={cn(styles.dialog, className)}
        onCancel={handleCancel}
        {...props}
      >
        {children}
      </dialog>
    </DialogContext>
  );
};

export const DialogHeader = ({ className, ...props }: ComponentProps<'div'>) => (
  <div className={cn(styles.header, className)} {...props} />
);

export const DialogTitle = ({ className, children, ...props }: ComponentProps<'h2'>) => (
  <h2 className={cn(styles.title, className)} id={useDialogContext().titleId} {...props}>
    {children}
  </h2>
);

export const DialogDescription = ({ className, ...props }: ComponentProps<'p'>) => (
  <p
    className={cn(styles.description, className)}
    id={useDialogContext().descriptionId}
    {...props}
  />
);

export const DialogFooter = ({ className, ...props }: ComponentProps<'div'>) => (
  <div className={cn(styles.footer, className)} {...props} />
);
