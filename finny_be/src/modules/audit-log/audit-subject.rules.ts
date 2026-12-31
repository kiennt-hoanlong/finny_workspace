import { EAuditObjectType } from '@finny/shared';

/** The width of `audit_logs.objectLabel`. */
export const OBJECT_LABEL_MAX_LENGTH = 300;

/** The fields a record is known by, under the names its table and its audit values give them. */
export interface ISubjectNaming {
  /** The code or number, shown first; the first of them that holds a value. */
  codes?: readonly string[];
  name?: string;
}

const CODE_AND_NAME: ISubjectNaming = { codes: ['code'], name: 'name' };

/**
 * How a record is named in the column "Bản ghi bị tác động" (FIN-21 UC-01, Dữ liệu 7): by its code
 * or number, then its name. A kind that is not here has no label of its own. A role is not here:
 * its line shows the display name it has when the line is read (quy-tac.md, QT-05).
 */
export const SUBJECT_NAMING: Partial<Record<EAuditObjectType, ISubjectNaming>> = {
  [EAuditObjectType.User]: { name: 'name' },
  [EAuditObjectType.Company]: CODE_AND_NAME,
  [EAuditObjectType.CompanyDualRoleEvidence]: { name: 'fileName' },
  [EAuditObjectType.Department]: CODE_AND_NAME,
  [EAuditObjectType.Employee]: { codes: ['code'], name: 'fullName' },
  [EAuditObjectType.Partner]: CODE_AND_NAME,
  [EAuditObjectType.PartnerAlias]: { name: 'name' },
  [EAuditObjectType.PartnerGroup]: CODE_AND_NAME,
  [EAuditObjectType.PartnerImport]: { name: 'fileName' },
  [EAuditObjectType.Account]: CODE_AND_NAME,
  [EAuditObjectType.JournalEntry]: { codes: ['entryNumber', 'documentNumber'] },
  [EAuditObjectType.FiscalYear]: { codes: ['year'] },
  [EAuditObjectType.MisaAccount]: CODE_AND_NAME,
  [EAuditObjectType.Currency]: CODE_AND_NAME,
  [EAuditObjectType.CashSource]: CODE_AND_NAME,
  [EAuditObjectType.ExpenseItem]: CODE_AND_NAME,
  [EAuditObjectType.Project]: CODE_AND_NAME,
  [EAuditObjectType.ProjectSubItem]: CODE_AND_NAME,
  [EAuditObjectType.VoucherType]: CODE_AND_NAME,
  [EAuditObjectType.SampleEntry]: CODE_AND_NAME,
  [EAuditObjectType.ReportLine]: CODE_AND_NAME,
  [EAuditObjectType.StoredFile]: { name: 'fileName' },
};

const textOf = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';

/** "DT00125 Công ty TNHH Vật tư Minh An"; `null` when the record has neither a code nor a name. */
export const composeSubjectLabel = (code: unknown, name: unknown): string | null => {
  const label = [textOf(code), textOf(name)].filter((part) => part !== '').join(' ');
  return label === '' ? null : label.slice(0, OBJECT_LABEL_MAX_LENGTH);
};

/** The label of a record of `objectType`, read from its row or from its audit values. */
export const readSubjectLabel = (
  objectType: EAuditObjectType,
  values: Record<string, unknown> | null | undefined,
): string | null => {
  const naming = SUBJECT_NAMING[objectType];
  if (!naming || !values) {
    return null;
  }
  const code = (naming.codes ?? []).map((key) => textOf(values[key])).find((text) => text !== '');
  return composeSubjectLabel(code, naming.name ? values[naming.name] : null);
};
