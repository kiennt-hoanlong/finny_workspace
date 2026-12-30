import { cloneElement, useId, useLayoutEffect } from 'react';

import { usePopup } from '../../hooks';
import { cn } from '../../utils';
import styles from './popover.module.css';

import type { MouseEvent, ReactElement, ReactNode, Ref, RefObject } from 'react';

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
  /** A panel that may be taller than the room it opens in: it stays in it, and scrolls. */
  isScrollable?: boolean;
  /** Extra class of the panel: width and padding are the content's. */
  className?: string;
}

interface IPopoverPanelProps {
  /** Positioned by usePopup (useAnchoredPosition). */
  ref: RefObject<HTMLDivElement | null>;
  id: string;
  /** Name of the dialog. */
  label: string;
  className?: string;
  children: ReactNode;
}

/**
 * The open panel of a popover: a non-modal dialog that takes the focus when it appears.
 * For popups opened by something else than a single trigger (the Date Input calendar).
 */
export const PopoverPanel = ({ ref, id, label, className, children }: IPopoverPanelProps) => {
  // Content that focuses itself (a calendar day) runs its effects first and keeps the focus.
  // This runs before the panel is positioned: never scroll the page to its first place.
  useLayoutEffect(() => {
    const panel = ref.current;
    if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
  }, [ref]);

  return (
    <div
      ref={ref}
      aria-label={label}
      className={cn(styles.popover, className)}
      id={id}
      role="dialog"
      tabIndex={-1}
    >
      {children}
    </div>
  );
};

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
  isScrollable = false,
  className,
}: IPopoverProps) => {
  const dialogId = useId();
  const { triggerRef, popupRef: dialogRef, isOpen, open, close } = usePopup<true>({ side, align });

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
        <PopoverPanel
          ref={dialogRef}
          className={cn(isScrollable && styles.scrollable, className)}
          id={dialogId}
          label={label}
        >
          {children}
        </PopoverPanel>
      ) : null}
    </>
  );
};
