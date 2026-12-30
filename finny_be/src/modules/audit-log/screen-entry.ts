import { EAuditAction, EAuditModule, EAuditObjectType, EAuditScreen } from '@finny/shared';
import { IAuditEntry } from './audit-log.service';

interface IScreenLine {
  module: EAuditModule;
  /** The company the exported data belongs to; `null` for data shared by every company. */
  companyId: string | null;
  /** The filter the file was made under and how many rows it holds, or what a print shows. */
  after: Record<string, unknown>;
}

/**
 * The line of an export or a print of a list or a report: it is about no record, so its object
 * type is "Màn hình" and the screen is named in the after value (FIN-21, table 4.1 row 6).
 */
export const composeScreenEntry = (
  action: typeof EAuditAction.Export | typeof EAuditAction.Print,
  screen: EAuditScreen,
  { module, companyId, after }: IScreenLine,
): IAuditEntry => ({
  action,
  objectType: EAuditObjectType.Screen,
  objectId: null,
  module,
  companyId,
  after: { ...after, screen },
});
