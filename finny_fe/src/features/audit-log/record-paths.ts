import { EAuditObjectType } from '@finny/shared';

import { APP_PATHS } from '@/constants';

/**
 * The page of a record, by its kind, for the kinds whose page is known by the id of the record.
 * The other kinds wait for the BA (issue #136): their line shows no button.
 */
const RECORD_PATHS: Partial<Record<EAuditObjectType, (id: string) => string>> = {
  [EAuditObjectType.User]: (id) => `${APP_PATHS.users}/${id}`,
  [EAuditObjectType.Company]: (id) => `${APP_PATHS.companies}/${id}`,
  [EAuditObjectType.Employee]: (id) => `${APP_PATHS.employees}/${id}`,
  [EAuditObjectType.Partner]: (id) => `${APP_PATHS.partners}/${id}`,
};

const isKnownKind = (objectType: string): objectType is EAuditObjectType =>
  Object.values<string>(EAuditObjectType).includes(objectType);

/** Where "Mở bản ghi" leads (UC-02 step 6); `null` for a kind without a page of its own. */
export const getRecordPath = (objectType: string, objectId: string | null): string | null => {
  if (objectId === null || !isKnownKind(objectType)) return null;
  return RECORD_PATHS[objectType]?.(objectId) ?? null;
};
