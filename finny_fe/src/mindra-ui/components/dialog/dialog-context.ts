import { createContext, use } from 'react';

export interface IDialogContext {
  titleId: string;
  descriptionId: string;
}

export const DialogContext = createContext<IDialogContext | null>(null);

export const useDialogContext = (): IDialogContext => {
  const context = use(DialogContext);
  if (!context) throw new Error('Dialog parts must be used inside <Dialog>');
  return context;
};
