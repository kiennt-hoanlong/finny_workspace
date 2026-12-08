import type { ComponentProps } from 'react';

export type TIconProps = Omit<ComponentProps<'svg'>, 'children'> & {
  /** Width and height. Figma draws every icon on a 16px grid. */
  size?: number | string;
};

type TIconBaseProps = TIconProps & { children: ComponentProps<'svg'>['children'] };

/** Base for every icon: 16px grid, stroke follows the text color, hidden from screen readers. */
export const Icon = ({ size = 16, children, ...props }: TIconBaseProps) => (
  <svg
    aria-hidden="true"
    fill="none"
    height={size}
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth={1.5}
    viewBox="0 0 16 16"
    width={size}
    {...props}
  >
    {children}
  </svg>
);
