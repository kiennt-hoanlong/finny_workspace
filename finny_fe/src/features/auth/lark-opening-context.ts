import { createContext, use } from 'react';

import { ELarkLoginHint } from '@finny/shared';

/** What opening the page inside Lark left for the login screen (FIN-04 UC-04 A2, E1). */
export interface ILarkOpeningNote {
  /** The line under "Đăng nhập". */
  hint: ELarkLoginHint;
  /** Sent with the login, so the session records which Lark account had Finny open. */
  ticket: string | null;
  /** Why Lark could not sign the person in: the lock of their account. */
  refusal: { error: unknown; at: number } | null;
}

export const NO_LARK_OPENING: ILarkOpeningNote = {
  hint: ELarkLoginHint.None,
  ticket: null,
  refusal: null,
};

export const LarkOpeningContext = createContext<ILarkOpeningNote>(NO_LARK_OPENING);

/** Nothing outside Lark: the login screen is then the one of a browser. */
export const useLarkOpeningNote = (): ILarkOpeningNote => use(LarkOpeningContext);
