import { EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { IAuditEntry, IAuditRejection } from '../audit-log/audit-log.service';

/** The audit line of a change to an account: shared data, about no single company. */
export const composeUserEntry = (
  action: EAuditAction,
  objectId: string,
  values: Pick<IAuditEntry, 'before' | 'after' | 'relatedCompanyIds'>,
): IAuditEntry => ({
  action,
  objectType: EAuditObjectType.User,
  module: EAuditModule.Fin01,
  objectId,
  companyId: null,
  ...values,
});

/** The audit line of an attempt on an account that a rule refused (FIN-01 QT-34 h). */
export const composeUserRejection = (
  objectId: string,
  rejection: Pick<IAuditRejection, 'path' | 'attempted' | 'reason'>,
): IAuditRejection => ({
  ...rejection,
  module: EAuditModule.Fin01,
  objectType: EAuditObjectType.User,
  objectId,
  companyId: null,
});
