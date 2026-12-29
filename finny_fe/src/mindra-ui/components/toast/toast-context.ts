import { createContext, use } from 'react';

/**
 * A result (`success`) or a refusal (`destructive`), as the Figma frames draw them; work under way
 * (`info`) and a result that leaves something to look at (`warning`).
 */
export type TToastTone = 'success' | 'destructive' | 'info' | 'warning';

export interface IToastContext {
  /**
   * Shows a sentence in the corner of the screen for a few seconds; `success` by default. The
   * `description` is the second line of the Figma "Toast".
   */
  showToast: (message: string, tone?: TToastTone, description?: string) => void;
}

export const ToastContext = createContext<IToastContext | null>(null);

export const useToast = (): IToastContext => {
  const context = use(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>');
  return context;
};
