import { EApiErrorCode } from '@finny/shared';

import { isApiError } from '@/lib';

import type { IProjectFormValues, ISubItemFormValues } from './schemas';

/** The refusals Figma draws under their field (1481:49163, 1482:50246); the rest above the buttons. */
const PROJECT_FIELDS: Partial<Record<EApiErrorCode, keyof IProjectFormValues>> = {
  [EApiErrorCode.ProjectCodeTaken]: 'code',
  [EApiErrorCode.ProjectCodeLocked]: 'code',
  [EApiErrorCode.ProjectEndBeforeStart]: 'endDate',
  [EApiErrorCode.ProjectCustomerNotSelectable]: 'customerPartnerId',
  [EApiErrorCode.ProjectCustomerRequired]: 'customerPartnerId',
  [EApiErrorCode.ProjectManagerNotSelectable]: 'managerUserId',
};

const SUB_ITEM_FIELDS: Partial<Record<EApiErrorCode, keyof ISubItemFormValues>> = {
  [EApiErrorCode.ProjectSubItemCodeTaken]: 'code',
  [EApiErrorCode.ProjectSubItemCodeLocked]: 'code',
  [EApiErrorCode.ProjectSubItemNameTaken]: 'name',
  [EApiErrorCode.ProjectSubItemCostTypeRequired]: 'costTypeId',
  [EApiErrorCode.ProjectSubItemCostTypeNotActive]: 'costTypeId',
  [EApiErrorCode.ProjectSubItemCostTypeNotItem]: 'costTypeId',
};

export const getProjectErrorField = (error: unknown): keyof IProjectFormValues | null =>
  isApiError(error) ? (PROJECT_FIELDS[error.code] ?? null) : null;

export const getSubItemErrorField = (error: unknown): keyof ISubItemFormValues | null =>
  isApiError(error) ? (SUB_ITEM_FIELDS[error.code] ?? null) : null;
