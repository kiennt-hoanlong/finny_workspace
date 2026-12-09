import { createContext } from 'react';

interface IMenuContext {
  /** Closes the menu and gives the focus back to its trigger. */
  close: () => void;
}

export const MenuContext = createContext<IMenuContext | null>(null);
