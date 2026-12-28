import { createContext, use } from 'react';

/** What the dialog says; the common sentence (MSG-CHUNG-01) without a title. */
export interface IRefusal {
  title?: string;
}

/** Outside `RequireAuth` there is no dialog to open. */
export const RefusalContext = createContext<(refusal: IRefusal) => void>(() => undefined);

/** Opens the dialog that says a page may not be opened. It outlives the page that asks for it. */
export const useShowRefusal = (): ((refusal: IRefusal) => void) => use(RefusalContext);
