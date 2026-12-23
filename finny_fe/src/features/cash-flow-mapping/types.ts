import type { ICashFlowMappingInput, IUpdateCashFlowMappingInput } from '@finny/shared';

export type TCreateCashFlowMappingVariables = ICashFlowMappingInput;

export interface IUpdateCashFlowMappingVariables {
  id: string;
  input: IUpdateCashFlowMappingInput;
}

export interface IDeleteCashFlowMappingVariables {
  id: string;
  /** The row as it was read: a newer one is not deleted. */
  expectedUpdatedAt: string;
}
