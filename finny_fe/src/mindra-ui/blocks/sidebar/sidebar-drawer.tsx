import { showAsModal } from '../../components';
import { cn } from '../../utils';
import styles from './sidebar-drawer.module.css';

import type { ReactNode, SyntheticEvent } from 'react';

interface ISidebarDrawerProps {
  open: boolean;
  /** Called with `false` on Escape or a click on the overlay. */
  onOpenChange: (open: boolean) => void;
  /** Accessible name of the drawer, e.g. "Menu". */
  label: string;
  /** Usually an expanded <Sidebar>. */
  children: ReactNode;
  className?: string;
}

/** Mobile: the sidebar slides in from the left as a modal drawer over an overlay. */
export const SidebarDrawer = ({
  open,
  onOpenChange,
  label,
  children,
  className,
}: ISidebarDrawerProps) => {
  if (!open) return null;

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    // React passes a nested dialog's cancel up the tree; Escape there is not meant for the drawer.
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    onOpenChange(false);
  };

  return (
    // The overlay is the dialog's own backdrop: a click outside the content closes it.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={showAsModal}
      aria-label={label}
      className={cn(styles.drawer, className)}
      onCancel={handleCancel}
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
    >
      {children}
    </dialog>
  );
};
