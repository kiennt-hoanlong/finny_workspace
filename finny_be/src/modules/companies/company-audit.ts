import { EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { IVersionedRecord } from '../access-control/record-versions.service';
import { IAuditEntry } from '../audit-log/audit-log.service';

/**
 * The audit line of a change to a company, under its column names (FIN-01 QT-34 b). It belongs
 * to the company itself, so its history and the log of that company both find it.
 */
export const composeCompanyEntry = (
  action: EAuditAction,
  companyId: string,
  values: Pick<IAuditEntry, 'before' | 'after'>,
): IAuditEntry => ({
  action,
  objectType: EAuditObjectType.Company,
  module: EAuditModule.Fin01,
  objectId: companyId,
  companyId,
  ...values,
});

/** A company as a refusal names it: "Pháp nhân HL" (FIN-01 mục 7.2 điểm 3). */
export const composeCompanyRecord = ({
  id,
  code,
  updatedAt,
}: {
  id: string;
  code: string;
  updatedAt: Date;
}): IVersionedRecord => ({
  objectType: EAuditObjectType.Company,
  objectId: id,
  companyId: id,
  names: [code],
  updatedAt,
});
