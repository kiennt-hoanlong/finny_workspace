import type { IUpdateExpenseItemInput } from '@finny/shared';

export interface IUpdateExpenseItemVariables {
  id: string;
  input: IUpdateExpenseItemInput;
}

/** The status changes of UC 4.9, as their routes name them. */
export type TExpenseItemStatusAction = 'activate' | 'deactivate' | 'reactivate';
