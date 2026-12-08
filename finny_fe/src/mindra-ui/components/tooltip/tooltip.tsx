import { cloneElement, useId, useState } from 'react';

import { cn } from '../../utils';
import styles from './tooltip.module.css';

import type {
  CSSProperties,
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  ReactElement,
  ReactNode,
} from 'react';

/** Props the tooltip adds to its trigger; the trigger's own handlers still run. */
interface ITooltipTriggerProps {
  'aria-describedby'?: string;
  onMouseEnter?: (event: MouseEvent<HTMLElement>) => void;
  onMouseLeave?: (event: MouseEvent<HTMLElement>) => void;
  onFocus?: (event: FocusEvent<HTMLElement>) => void;
  onBlur?: (event: FocusEvent<HTMLElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
}

interface ITooltipProps {
  content: ReactNode;
  /** `top` by default; `right` beside the trigger (collapsed sidebar). */
  side?: 'top' | 'right';
  /** One focusable element, e.g. an IconButton. */
  children: ReactElement<ITooltipTriggerProps>;
}

/**
 * Anchor point of the tooltip, in viewport coordinates. The tooltip is `position: fixed`, so
 * no scrolling or clipping container (sidebar, grid) can cut it.
 */
const getAnchor = (trigger: HTMLElement, side: 'top' | 'right'): CSSProperties => {
  const rect = trigger.getBoundingClientRect();
  return side === 'right'
    ? { top: rect.top + rect.height / 2, left: rect.right }
    : { top: rect.top, left: rect.left + rect.width / 2 };
};

/** Figma "Tooltip": short hint above its trigger, on hover or keyboard focus. Esc hides it. */
export const Tooltip = ({ content, side = 'top', children }: ITooltipProps) => {
  const id = useId();
  const [anchor, setAnchor] = useState<CSSProperties | null>(null);
  const trigger = children.props;
  const show = (element: HTMLElement) => setAnchor(getAnchor(element, side));
  const hide = () => setAnchor(null);

  return (
    <span className={styles.root}>
      {cloneElement(children, {
        'aria-describedby': id,
        onMouseEnter: (event: MouseEvent<HTMLElement>) => {
          trigger.onMouseEnter?.(event);
          show(event.currentTarget);
        },
        onMouseLeave: (event: MouseEvent<HTMLElement>) => {
          trigger.onMouseLeave?.(event);
          hide();
        },
        onFocus: (event: FocusEvent<HTMLElement>) => {
          trigger.onFocus?.(event);
          show(event.currentTarget);
        },
        onBlur: (event: FocusEvent<HTMLElement>) => {
          trigger.onBlur?.(event);
          hide();
        },
        onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
          trigger.onKeyDown?.(event);
          if (event.key === 'Escape') hide();
        },
      })}
      <span
        className={cn(styles.tooltip, styles[side])}
        hidden={!anchor}
        id={id}
        role="tooltip"
        style={anchor ?? undefined}
      >
        {content}
      </span>
    </span>
  );
};
