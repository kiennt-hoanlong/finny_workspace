import { EAuditAction, EAuditModule, EAuditObjectType, EDepartmentStatus } from '@finny/shared';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { workingCompanyOf } from './department-tree.service';

/** Who saves, where, as the control notices and the audit log name them. */
export interface IWriter {
  user: IAuthUser;
  companyId: string;
  actor: string;
  audit: IAuditContext;
}

/** A department as its audit lines keep it. */
export interface IDepartmentValues {
  code?: string;
  name?: string;
  parentId?: string | null;
  headUserId?: string | null;
  status?: EDepartmentStatus;
  isHrDepartment?: boolean;
}

export const composeDepartmentEntry = (
  action: EAuditAction,
  id: string,
  companyId: string,
  values: { before?: IDepartmentValues; after?: IDepartmentValues },
): IAuditEntry => ({
  action,
  objectType: EAuditObjectType.Department,
  module: EAuditModule.Fin01Hr,
  objectId: id,
  companyId,
  before: values.before ? { ...values.before } : null,
  after: values.after ? { ...values.after } : null,
});

export const composeWriter = (user: IAuthUser, actor: string, audit: IAuditContext): IWriter => ({
  user,
  companyId: workingCompanyOf(user),
  actor,
  audit,
});
