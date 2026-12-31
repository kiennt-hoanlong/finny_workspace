import { Button } from './button';

import type { ComponentProps } from 'react';

type TBusyButtonProps = ComponentProps<typeof Button> & {
  /** The press is being carried out: no second one is taken until it has an outcome. */
  isBusy: boolean;
  /** What the button reads meanwhile, such as "Đang xử lý…". */
  busyLabel: string;
};

/**
 * A button whose press takes a while: while it is carried out the button is dimmed and reads
 * `busyLabel`, so pressing twice does the thing once.
 */
export const BusyButton = ({
  isBusy,
  busyLabel,
  disabled,
  children,
  ...props
}: TBusyButtonProps) => (
  <Button {...props} aria-busy={isBusy} disabled={isBusy || disabled === true}>
    {isBusy ? busyLabel : children}
  </Button>
);
