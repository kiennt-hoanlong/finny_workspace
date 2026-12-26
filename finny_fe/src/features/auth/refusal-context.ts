import { createContext, use } from 'react';

/** Outside `RequireAuth` there is no dialog to open. */
export const RefusalContext = createContext<() => void>(() => undefined);

/** Opens the dialog that says a page may not be opened. It outlives the page that asks for it. */
export const useShowRefusal = (): (() => void) => use(RefusalContext);
