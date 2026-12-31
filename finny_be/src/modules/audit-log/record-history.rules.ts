import {
  EAuditAction,
  EAuditObjectType,
  ERecordHistoryChange,
  ERecordHistoryField,
  IRecordHistoryChange,
  TRecordHistoryValue,
} from '@finny/shared';
import { formatOwnershipRatio } from '../../common/rules/ownership-ratio';
import { maskStoredNumber } from './audit-log.rules';

/**
 * The kinds of record a history value can point to. A company is `code · name` for a parent
 * company, and its display name alone (`COMPANY_DISPLAY`) in the history of a user account.
 */
export type TReferenceKind =
  'COMPANY' | 'COMPANY_DISPLAY' | 'DEPARTMENT' | 'USER' | 'EMPLOYEE' | 'BANK' | 'ROLE';

/** How the name of each related record is shown, by id. */
export type TReferenceNames = Record<TReferenceKind, ReadonlyMap<string, string>>;

/** A field of a record as the history shows it, and the key its audit lines store it under. */
export interface IHistoryField {
  field: ERecordHistoryField;
  key: string;
  reference?: TReferenceKind;
  isRatio?: boolean;
  /** Personal data, stored encrypted: shown by its last four digits (QT-21a b). */
  isPersonal?: boolean;
}

/** One audit line about the record, with the name of who acted. */
export interface IHistoryLine {
  seq: number;
  occurredAt: Date;
  actorName: string | null;
  action: string;
  objectType: string;
  objectId: string | null;
  before: unknown;
  after: unknown;
}

/** One change of a line, with the moment and the person of the line. */
export interface IHistoryRow extends IRecordHistoryChange {
  /** The number of the line, then the place of the change in it. */
  id: string;
  occurredAt: string;
  actorName: string | null;
}

/** A row before the ids of related records are replaced by their names. */
export interface IRawHistoryRow extends Omit<IHistoryRow, 'parentName' | 'companyName'> {
  reference: TReferenceKind | null;
  /** The creation of a department: the parent it was created under (Figma 739:97278). */
  createdUnderId: string | null;
  /** A role assigned to or removed from a user: the company it is held at. */
  companyId: string | null;
}

/** What a row says, before the moment and the person of its line are added. */
export type THistoryRowDraft = Omit<IRawHistoryRow, 'id' | 'occurredAt' | 'actorName'>;

/** The fields of a company, in the order of its form (FIN-01 Bảng 4.6). */
export const COMPANY_HISTORY_FIELDS: readonly IHistoryField[] = [
  { field: ERecordHistoryField.Name, key: 'name' },
  { field: ERecordHistoryField.ShortName, key: 'shortName' },
  { field: ERecordHistoryField.TaxCode, key: 'taxCode' },
  { field: ERecordHistoryField.Address, key: 'address' },
  { field: ERecordHistoryField.DualRoleAllowed, key: 'allowDualRoles' },
  { field: ERecordHistoryField.Parent, key: 'parentCompanyId', reference: 'COMPANY' },
  { field: ERecordHistoryField.OwnershipRatio, key: 'ownershipRatio', isRatio: true },
  { field: ERecordHistoryField.ChiefAccountant, key: 'chiefAccountantId', reference: 'USER' },
  { field: ERecordHistoryField.LegalRepresentative, key: 'legalRepId', reference: 'USER' },
];

/** The fields of a department, in the order of its form (FIN-01 Bảng 4.7). */
export const DEPARTMENT_HISTORY_FIELDS: readonly IHistoryField[] = [
  { field: ERecordHistoryField.Name, key: 'name' },
  { field: ERecordHistoryField.Parent, key: 'parentId', reference: 'DEPARTMENT' },
  { field: ERecordHistoryField.Head, key: 'headUserId', reference: 'USER' },
];

/** The fields of an employee record, in the order of its form (FIN-01 Bảng 4.8). */
export const EMPLOYEE_HISTORY_FIELDS: readonly IHistoryField[] = [
  { field: ERecordHistoryField.Code, key: 'code' },
  { field: ERecordHistoryField.Name, key: 'fullName' },
  { field: ERecordHistoryField.Account, key: 'userId', reference: 'USER' },
  { field: ERecordHistoryField.Department, key: 'departmentId', reference: 'DEPARTMENT' },
  { field: ERecordHistoryField.JobTitle, key: 'jobTitle' },
  { field: ERecordHistoryField.Manager, key: 'managerId', reference: 'EMPLOYEE' },
  { field: ERecordHistoryField.PersonalTaxCode, key: 'personalTaxCode', isPersonal: true },
  { field: ERecordHistoryField.CitizenId, key: 'citizenId', isPersonal: true },
  { field: ERecordHistoryField.SocialInsuranceNo, key: 'socialInsuranceNo', isPersonal: true },
  { field: ERecordHistoryField.PayrollBank, key: 'bankId', reference: 'BANK' },
  { field: ERecordHistoryField.PayrollAccountNo, key: 'bankAccountNo', isPersonal: true },
  { field: ERecordHistoryField.PayrollHolder, key: 'bankAccountHolder' },
  { field: ERecordHistoryField.HireDate, key: 'hireDate' },
  { field: ERecordHistoryField.ResignationDate, key: 'resignationDate' },
  { field: ERecordHistoryField.RehireDate, key: 'rehireDate' },
];

/** The fields of an account of the chart, in the order of its form (FIN-02 Bảng 4.2). */
export const ACCOUNT_HISTORY_FIELDS: readonly IHistoryField[] = [
  { field: ERecordHistoryField.Name, key: 'name' },
  { field: ERecordHistoryField.NameEn, key: 'nameEn' },
  { field: ERecordHistoryField.TracksPartner, key: 'tracksPartner' },
  { field: ERecordHistoryField.TracksForeignCurrency, key: 'tracksForeignCurrency' },
  { field: ERecordHistoryField.RequiresEmployee, key: 'requiresEmployee' },
  { field: ERecordHistoryField.RequiresDepartment, key: 'requiresDepartment' },
  { field: ERecordHistoryField.RequiresProject, key: 'requiresProject' },
  { field: ERecordHistoryField.RequiresExpenseItem, key: 'requiresExpenseItem' },
  { field: ERecordHistoryField.RequiresCashSource, key: 'requiresCashSource' },
  { field: ERecordHistoryField.ForeignMonetaryItem, key: 'isForeignMonetaryItem' },
  { field: ERecordHistoryField.PostingLocked, key: 'postingLocked' },
  { field: ERecordHistoryField.ManualControlLevel, key: 'manualControlLevel' },
];

const STATUS_CHANGES: Readonly<Record<string, ERecordHistoryChange>> = {
  'ACTIVE>INACTIVE': ERecordHistoryChange.Deactivated,
  'INACTIVE>ACTIVE': ERecordHistoryChange.Reactivated,
  'ACTIVE>RESIGNED': ERecordHistoryChange.Resigned,
  'RESIGNED>ACTIVE': ERecordHistoryChange.Rehired,
};

/** The `before` or `after` of a line, by field; nothing for a line without it. */
export const valuesOf = (json: unknown): Record<string, unknown> =>
  typeof json === 'object' && json !== null && !Array.isArray(json)
    ? (json as Record<string, unknown>)
    : {};

const toValue = (value: unknown): TRecordHistoryValue => {
  if (typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  return typeof value === 'number' ? String(value) : null;
};

/** A stored ownership ratio, a fraction of 1, as `ICompanyDetail` writes it: `0.92` is `92.00`. */
export const formatHistoryRatio = (value: unknown): string | null =>
  typeof value === 'string' || typeof value === 'number' ? formatOwnershipRatio(value) : null;

/** `code · name` of a record, as the history names a parent or a new record. */
export const composeCodedName = (code: string, name: string): string => `${code} · ${name}`;

/** A row of `change`: everything it does not say is empty. */
export const composeHistoryDraft = (
  change: ERecordHistoryChange,
  rest: Partial<THistoryRowDraft> = {},
): THistoryRowDraft => ({
  change,
  field: null,
  before: null,
  after: null,
  reference: null,
  createdUnderId: null,
  companyId: null,
  followedCode: null,
  permissionCode: null,
  ...rest,
});

/** A stored value of `field` as a history shows it: a personal number by its last four digits. */
export const showHistoryValue = (
  { isRatio, isPersonal }: IHistoryField,
  value: unknown,
  decrypt: (stored: string) => string = (stored) => stored,
): TRecordHistoryValue => {
  if (isPersonal) {
    // These fields were encrypted from their first line on: none holds a number as typed.
    const masked = maskStoredNumber(value, { isEncrypted: () => true, decrypt });
    return typeof masked === 'string' ? masked : null;
  }
  return isRatio ? formatHistoryRatio(value) : toValue(value);
};

/** One row per field whose value changed, in the order of `fields`. */
export const composeFieldDrafts = (
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  fields: readonly IHistoryField[],
  decrypt: (stored: string) => string = (stored) => stored,
): THistoryRowDraft[] =>
  fields.flatMap((shown) => {
    const { field, key, reference } = shown;
    if (!(key in after) || before[key] === after[key]) {
      return [];
    }
    return [
      composeHistoryDraft(ERecordHistoryChange.Updated, {
        field,
        before: showHistoryValue(shown, before[key], decrypt),
        after: showHistoryValue(shown, after[key], decrypt),
        reference: reference ?? null,
        followedCode: typeof after.followedCode === 'string' ? after.followedCode : null,
      }),
    ];
  });

/** The rows of one line, each with the moment and the person of the line. */
export const toHistoryRows = (
  line: IHistoryLine,
  drafts: readonly THistoryRowDraft[],
): IRawHistoryRow[] =>
  drafts.map((draft, index) => ({
    id: `${line.seq}-${index}`,
    occurredAt: line.occurredAt.toISOString(),
    actorName: line.actorName,
    ...draft,
  }));

/**
 * The rows one audit line gives (FIN-01 QT-34 e): one for a creation, a status change or an
 * evidence file, otherwise one per field whose value changed, in the order of `fields`.
 */
export const explodeHistoryLine = (
  line: IHistoryLine,
  fields: readonly IHistoryField[],
  decrypt?: (stored: string) => string,
): IRawHistoryRow[] => {
  const before = valuesOf(line.before);
  const after = valuesOf(line.after);

  if (line.objectType === EAuditObjectType.CompanyDualRoleEvidence) {
    return toHistoryRows(line, [
      composeHistoryDraft(ERecordHistoryChange.EvidenceUploaded, {
        after: toValue(after.fileName),
      }),
    ]);
  }
  if (line.action === EAuditAction.Create) {
    const { code, parentId } = after;
    // An employee record keeps its name as `fullName`.
    const name = after.name ?? after.fullName;
    return toHistoryRows(line, [
      composeHistoryDraft(ERecordHistoryChange.Created, {
        after:
          typeof code === 'string' && typeof name === 'string'
            ? composeCodedName(code, name)
            : null,
        createdUnderId:
          line.objectType === EAuditObjectType.Department && typeof parentId === 'string'
            ? parentId
            : null,
      }),
    ]);
  }
  if (line.action === EAuditAction.Delete) {
    // The line keeps what the record was (FIN-21 UC-03 A3): it is named as when it was created.
    const name = before.name ?? before.fullName;
    return toHistoryRows(line, [
      composeHistoryDraft(ERecordHistoryChange.Deleted, {
        before:
          typeof before.code === 'string' && typeof name === 'string'
            ? composeCodedName(before.code, name)
            : null,
      }),
    ]);
  }
  const statusChange = STATUS_CHANGES[`${String(before.status)}>${String(after.status)}`];
  return toHistoryRows(line, [
    ...(statusChange ? [composeHistoryDraft(statusChange)] : []),
    ...composeFieldDrafts(before, after, fields, decrypt),
  ]);
};

/** The ids every row points to, by kind, to read their names in one query each. */
export const collectHistoryReferences = (
  rows: readonly IRawHistoryRow[],
): Record<TReferenceKind, string[]> => {
  const ids: Record<TReferenceKind, Set<string>> = {
    COMPANY: new Set(),
    COMPANY_DISPLAY: new Set(),
    DEPARTMENT: new Set(),
    USER: new Set(),
    EMPLOYEE: new Set(),
    BANK: new Set(),
    ROLE: new Set(),
  };
  rows.forEach(({ reference, before, after, createdUnderId, companyId }) => {
    if (createdUnderId) {
      ids.DEPARTMENT.add(createdUnderId);
    }
    if (companyId) {
      ids.COMPANY_DISPLAY.add(companyId);
    }
    if (reference) {
      [before, after].forEach((value) => {
        if (typeof value === 'string') {
          ids[reference].add(value);
        }
      });
    }
  });
  return {
    COMPANY: [...ids.COMPANY],
    COMPANY_DISPLAY: [...ids.COMPANY_DISPLAY],
    DEPARTMENT: [...ids.DEPARTMENT],
    USER: [...ids.USER],
    EMPLOYEE: [...ids.EMPLOYEE],
    BANK: [...ids.BANK],
    ROLE: [...ids.ROLE],
  };
};

/**
 * Related records shown by name as they are now; one deleted since shows as empty. The parent of a
 * creation is named by `departmentNames` (the name alone, as Figma 739:97278 draws it).
 */
export const resolveHistoryRows = <T extends IRawHistoryRow>(
  rows: readonly T[],
  names: TReferenceNames,
  departmentNames: ReadonlyMap<string, string>,
): (Omit<T, 'reference' | 'createdUnderId' | 'companyId'> &
  Pick<IHistoryRow, 'parentName' | 'companyName'>)[] =>
  rows.map(({ reference, createdUnderId, companyId, ...row }) => {
    const parentName = createdUnderId ? (departmentNames.get(createdUnderId) ?? null) : null;
    const companyName = companyId ? (names.COMPANY_DISPLAY.get(companyId) ?? null) : null;
    if (!reference) {
      return { ...row, parentName, companyName };
    }
    const nameOf = (value: TRecordHistoryValue): TRecordHistoryValue =>
      typeof value === 'string' ? (names[reference].get(value) ?? null) : value;
    return {
      ...row,
      before: nameOf(row.before),
      after: nameOf(row.after),
      parentName,
      companyName,
    };
  });

/** What a change says, without the moment and the person its milestone tells once. */
export const toHistoryChange = ({
  change,
  field,
  before,
  after,
  parentName,
  followedCode,
  companyName,
  permissionCode,
}: IRecordHistoryChange): IRecordHistoryChange => ({
  change,
  field,
  before,
  after,
  parentName,
  followedCode,
  companyName,
  permissionCode,
});

const VIETNAM_OFFSET = '+07:00';
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * `from` and `to` (`YYYY-MM-DD`, both included) as a range of moments, the days counted in
 * Vietnam time. `undefined` when neither is given.
 */
export const composeHistoryRange = (
  from: string | undefined,
  to: string | undefined,
): { gte?: Date; lt?: Date } | undefined => {
  if (!from && !to) {
    return undefined;
  }
  const startOf = (day: string): Date => new Date(`${day}T00:00:00${VIETNAM_OFFSET}`);
  return {
    ...(from ? { gte: startOf(from) } : {}),
    ...(to ? { lt: new Date(startOf(to).getTime() + DAY_MS) } : {}),
  };
};
