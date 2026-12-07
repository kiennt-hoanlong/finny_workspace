import { createContext, use } from 'react';

export interface ITabsContext {
  value: string;
  setValue: (value: string) => void;
  /** Prefix of the tab and panel ids, unique per Tabs. */
  baseId: string;
}

export const TabsContext = createContext<ITabsContext | null>(null);

export const useTabsContext = (): ITabsContext => {
  const context = use(TabsContext);
  if (!context) throw new Error('Tabs parts must be used inside <Tabs>');
  return context;
};

export const getTabId = (baseId: string, value: string): string => `${baseId}-tab-${value}`;
export const getPanelId = (baseId: string, value: string): string => `${baseId}-panel-${value}`;
