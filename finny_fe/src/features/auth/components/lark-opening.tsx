import { isInsideLark } from '../lark-client';
import { LarkOpeningContext } from '../lark-opening-context';
import { useLarkOpening } from '../use-lark-opening';

import type { ReactNode } from 'react';

interface ILarkOpeningProps {
  /** Shown while Lark and the server are asked who has the page open. */
  splash: ReactNode;
  children: ReactNode;
}

/** Inside Lark: nothing of the app shows until the opening is answered. */
const LarkOpeningInside = ({ splash, children }: ILarkOpeningProps) => {
  const { isPending, note } = useLarkOpening();
  if (isPending) return splash;
  return <LarkOpeningContext value={note}>{children}</LarkOpeningContext>;
};

/**
 * Around every page (FIN-04 UC-04). In a browser it does nothing: the app is the one of a browser.
 * Inside Lark it first lets Lark vouch for who has the page open, which may sign them in without a
 * password, keep their session, or end the session of someone else.
 */
export const LarkOpening = ({ splash, children }: ILarkOpeningProps) =>
  isInsideLark() ? <LarkOpeningInside splash={splash}>{children}</LarkOpeningInside> : children;
