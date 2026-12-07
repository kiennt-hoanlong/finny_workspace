import { cloneElement, useId, useLayoutEffect } from 'react';

import { usePopup } from '../../hooks';
import { cn } from '../../utils';
import styles from './popover.module.css';

import type { MouseEvent, ReactElement, ReactNode, Ref } from 'react';

import type { TPopupAlign, TPopupSide } from '../../utils';

/** Props the popover adds to its trigger; the trigger's own click handler still runs. */
interface IPopoverTriggerProps {
  ref?: Ref<HTMLElement>;
  'aria-haspopup'?: 'dialog';
  'aria-expanded'?: boolean;
  'aria-controls'?: string;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
}

interface IPopoverProps {
  /** One button that opens the popover. Its own ref is replaced. */
  trigger: ReactElement<IPopoverTriggerProps>;
  /** Name of the dialog, e.g. "Thông báo". */
  label: string;
  children: ReactNode;
  side?: TPopupSide;
  align?: TPopupAlign;
  /** Extra class of the panel: width and padding are the content's. */
  className?: string;
}

/**
 * Popover: a non-modal dialog opened from a button (Figma "Popover / Thông báo", the
 * Calendar). The focus moves into it; Escape or a press outside closes it.
 */
export const Popover = ({
  trigger,
  label,
  children,
  side = 'bottom',
  align = 'start',
  className,
}: IPopoverProps) => {
  const dialogId = useId();
  const { triggerRef, popupRef: dialogRef, isOpen, open, close } = usePopup<true>({ side, align });

  // Content that focuses itself (a calendar day) runs its effects first and keeps the focus.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen && dialog && !dialog.contains(document.activeElement)) dialog.focus();
  }, [isOpen, dialogRef]);

  return (
    <>
      {cloneElement(trigger, {
        ref: triggerRef,
        'aria-haspopup': 'dialog',
        'aria-expanded': isOpen,
        'aria-controls': isOpen ? dialogId : undefined,
        onClick: (event: MouseEvent<HTMLElement>) => {
          trigger.props.onClick?.(event);
          if (isOpen) close(false);
          else open(true);
        },
      })}
      {isOpen ? (
        <div
          ref={dialogRef}
          aria-label={label}
          className={cn(styles.popover, className)}
          id={dialogId}
          role="dialog"
          tabIndex={-1}
        >
          {children}
        </div>
      ) : null}
    </>
  );
};
