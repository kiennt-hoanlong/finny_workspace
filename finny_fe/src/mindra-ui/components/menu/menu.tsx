import { cloneElement, useId, useLayoutEffect } from 'react';

import { usePopup } from '../../hooks';
import { cn } from '../../utils';
import { MenuContext } from './menu-context';
import { findTypeaheadIndex, getWrappedIndex } from './menu-navigation';
import styles from './menu.module.css';

import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode, Ref, RefObject } from 'react';

import type { TPopupAlign, TPopupSide } from '../../utils';

/** Props the menu adds to its trigger; the trigger's own handlers still run. */
interface IMenuTriggerProps {
  id?: string;
  ref?: Ref<HTMLElement>;
  'aria-haspopup'?: 'menu';
  'aria-expanded'?: boolean;
  'aria-controls'?: string;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
}

interface IMenuProps {
  /** One button that opens the menu; it also names the menu. Its own ref is replaced. */
  trigger: ReactElement<IMenuTriggerProps>;
  /** MenuItem, MenuSeparator, MenuGroup, MenuHeader. */
  children: ReactNode;
  /** `bottom` by default; flips when there is no room. */
  side?: TPopupSide;
  /** `start` by default: left edges lined up; `end`: right edges. */
  align?: TPopupAlign;
  /** Element the menu lines up with, the trigger by default (Split Button: the whole group). */
  anchorRef?: RefObject<HTMLElement | null>;
  /** Name of the menu when it differs from the trigger's, e.g. "Số dòng/trang". */
  label?: string;
  /** Extra class of the menu panel, e.g. a width or a gap. */
  className?: string;
}

type TFocusTarget = 'first' | 'last';

/** Enabled items, in order. Disabled items are skipped by every key. */
const getItems = (menu: HTMLElement | null): HTMLElement[] =>
  menu ? [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)')] : [];

/** Index of the item a key moves to, or undefined for keys the menu does not handle. */
const getTargetIndex = (key: string, items: HTMLElement[], current: number) => {
  if (key === 'ArrowDown') return getWrappedIndex(current, 1, items.length);
  if (key === 'ArrowUp') return getWrappedIndex(current, -1, items.length);
  if (key === 'Home') return 0;
  if (key === 'End') return items.length - 1;
  if (key.length === 1 && key !== ' ')
    return findTypeaheadIndex(
      items.map((item) => item.textContent),
      current,
      key,
    );
  return undefined;
};

/**
 * Menu Button (WAI-ARIA): a trigger opening a list of actions, from the Figma "Menu Item" and
 * "Menu / …" components. The focus moves into the menu; arrows, Home/End and typing a letter
 * move it; Enter or Space runs an item; Escape, Tab or a press outside closes the menu.
 */
export const Menu = ({
  trigger,
  children,
  side = 'bottom',
  align = 'start',
  anchorRef,
  label,
  className,
}: IMenuProps) => {
  const menuId = useId();
  const ownTriggerId = useId();
  const triggerId = trigger.props.id ?? ownTriggerId;
  const {
    triggerRef,
    popupRef: menuRef,
    openState: openWith,
    isOpen,
    open: setOpenWith,
    close,
  } = usePopup<TFocusTarget>({ side, align, anchorRef });

  useLayoutEffect(() => {
    const items = getItems(menuRef.current);
    if (openWith) (openWith === 'first' ? items[0] : items.at(-1))?.focus();
  }, [openWith, menuRef]);

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Tab') {
      // The browser then moves the focus on from the trigger.
      close(true);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const items = getItems(menuRef.current);
    const current = items.findIndex((item) => item === document.activeElement);
    const target = getTargetIndex(event.key, items, current);
    if (target === undefined) return;
    event.preventDefault();
    items[target]?.focus();
  };

  return (
    <>
      {cloneElement(trigger, {
        id: triggerId,
        ref: triggerRef,
        'aria-haspopup': 'menu',
        'aria-expanded': isOpen,
        'aria-controls': isOpen ? menuId : undefined,
        onClick: (event: MouseEvent<HTMLElement>) => {
          trigger.props.onClick?.(event);
          setOpenWith(isOpen ? null : 'first');
        },
        onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
          trigger.props.onKeyDown?.(event);
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          setOpenWith(event.key === 'ArrowDown' ? 'first' : 'last');
        },
      })}
      {isOpen ? (
        <MenuContext value={{ close: () => close(true) }}>
          <div
            ref={menuRef}
            aria-label={label}
            aria-labelledby={label === undefined ? triggerId : undefined}
            className={cn(styles.menu, className)}
            id={menuId}
            onKeyDown={handleMenuKeyDown}
            role="menu"
            tabIndex={-1}
          >
            {children}
          </div>
        </MenuContext>
      ) : null}
    </>
  );
};
