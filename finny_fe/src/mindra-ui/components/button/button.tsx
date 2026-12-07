import { buttonVariants } from './button-variants';

import type { ComponentProps } from 'react';

import type { TButtonSize, TButtonVariant } from './button-variants';

type TButtonProps = ComponentProps<'button'> & { variant?: TButtonVariant; size?: TButtonSize };

/** Figma "Button": 6 variants × 3 sizes. Put an icon before the label as a child. */
export const Button = ({ className, variant, size, type, ...props }: TButtonProps) => (
  <button
    className={buttonVariants({ variant, size, className })}
    type={type === 'submit' ? 'submit' : 'button'}
    {...props}
  />
);
