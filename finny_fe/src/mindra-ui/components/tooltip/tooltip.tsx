import { cloneElement, useId, useLayoutEffect, useRef, useState } from 'react';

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
  'aria-labelledby'?: string;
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
  /**
   * `description` by default. `label` makes the tooltip the trigger's name, for icon-only
   * buttons that have no other name; the name is then not read a second time as a description.
   */
  as?: 'description' | 'label';
  /** For sentences rather than a hint: takes several lines, and stays inside the window. */
  isWrapped?: boolean;
  /** One focusable element, e.g. an IconButton. */
  children: ReactElement<ITooltipTriggerProps>;
}

/**
 * Anchor point of the tooltip, in viewport coordinates. The tooltip is `position: fixed`, so
 * no scrolling or clipping container (sidebar, grid) can cut it. The style sheet reads the left one
 * too, to keep the tooltip inside the window.
 */
const getAnchor = (trigger: HTMLElement, side: 'top' | 'right'): CSSProperties => {
  const rect = trigger.getBoundingClientRect();
  const [top, left] =
    side === 'right'
      ? [rect.top + rect.height / 2, rect.right]
      : [rect.top, rect.left + rect.width / 2];
  return { top, left, '--tooltip-left': `${left}px` } as CSSProperties;
};

/** The least room between a tooltip of several lines and the edge of the window, in px. */
const WINDOW_GAP = 8;

/** How far to move a tooltip sideways for it to stay inside the window. */
const getWindowShift = ({ left, right }: DOMRect): number => {
  if (left < WINDOW_GAP) return WINDOW_GAP - left;
  return Math.min(0, document.documentElement.clientWidth - WINDOW_GAP - right);
};

/** Figma "Tooltip": short hint above its trigger, on hover or keyboard focus. Esc hides it. */
export const Tooltip = ({
  content,
  side = 'top',
  as = 'description',
  isWrapped = false,
  children,
}: ITooltipProps) => {
  const id = useId();
  const [anchor, setAnchor] = useState<CSSProperties | null>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const trigger = children.props;
  // Joined with the ids the trigger already points to, so its own label or hint stays.
  const relation = as === 'label' ? 'aria-labelledby' : 'aria-describedby';
  const show = (element: HTMLElement) => setAnchor(getAnchor(element, side));
  const hide = () => setAnchor(null);

  // Its width is known only once it shows.
  useLayoutEffect(() => {
    const tooltip = tooltipRef.current;
    if (!tooltip || !anchor || !isWrapped) return;
    tooltip.style.margin = '0';
    const rect = tooltip.getBoundingClientRect();
    tooltip.style.marginLeft = `${getWindowShift(rect)}px`;
    const below = tooltip.previousElementSibling?.getBoundingClientRect();
    // No room above: under its trigger.
    const isCut = below !== undefined && rect.top < WINDOW_GAP;
    tooltip.style.marginTop = isCut ? `${below.bottom + WINDOW_GAP - rect.top}px` : '0';
  }, [anchor, isWrapped]);

  return (
    <span className={styles.root}>
      {cloneElement(children, {
        [relation]: cn(trigger[relation], id),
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
        ref={tooltipRef}
        className={cn(styles.tooltip, styles[side], isWrapped && styles.wrapped)}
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
