import { createContext, use } from 'react';

import type { RefCallback } from 'react';

/**
 * A result (`success`), one that went through in part (`warning`) or a refusal (`destructive`), as the
 * Figma frames draw them.
 */
export type TToastTone = 'success' | 'warning' | 'destructive';

export interface IToastContext {
  /**
   * Shows a sentence in the corner of the screen for a few seconds; `success` by default. The
   * `description` is the second line of the Figma "Toast".
   */
  showToast: (message: string, tone?: TToastTone, description?: string) => void;
}

export const ToastContext = createContext<IToastContext | null>(null);

/** Ref callback of `ToastOutlet`: lends its element to the sentences while it is in the page. */
export const ToastOutletContext = createContext<RefCallback<HTMLElement>>(() => undefined);

export const useToast = (): IToastContext => {
  const context = use(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>');
  return context;
};
