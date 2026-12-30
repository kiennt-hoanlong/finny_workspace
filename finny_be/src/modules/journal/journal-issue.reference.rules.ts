import {
  EDepartmentStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPartnerStatus,
  IJournalEntryLineInput,
  IJournalIssue,
} from '@finny/shared';
import { CashSourceStatus, CatalogStatus, ExpenseItemStatus, ProjectStatus } from '@prisma/client';
import type { ILineReferences } from './ledger-catalog.service';

/**
 * An issue of one line, before the line is placed in its entry. Its severity is the one saving a
 * draft gives it: an error refuses the save, a warning is saved and refused at posting.
 */
export type TLineIssue = Omit<IJournalIssue, 'lineNo' | 'pairNo' | 'side'>;

/** The issue when the condition holds, so that a list of checks reads as one list. */
export const issueIf = (condition: boolean, issue: TLineIssue): TLineIssue[] =>
  condition ? [issue] : [];

/** The fields of a line that point to a catalogue. */
export type TLineReferenceField =
  | 'accountId'
  | 'partnerId'
  | 'employeeId'
  | 'departmentId'
  | 'expenseItemId'
  | 'projectId'
  | 'projectItemId'
  | 'fundSourceId';

/** What a line points to, or pointed to when it was last saved. */
export type TLineReferenceValues = Pick<IJournalEntryLineInput, TLineReferenceField>;

/** What an entry pointed to when it was last saved or posted. */
export interface ISavedReferences {
  /** An entry in the books keeps whatever is left as it was; a draft keeps only its partners. */
  isDraft: boolean;
  currencyCode: string;
  /** By line id. */
  lines: ReadonlyMap<string, TLineReferenceValues>;
}

export interface IReferenceIssueCheck {
  line: TLineReferenceValues;
  references: ILineReferences;
  /** The same line as the entry has it; `undefined` for a line that is new. */
  savedLine: TLineReferenceValues | undefined;
  /** Whether the entry is not in the books yet. */
  isDraft: boolean;
}

type TKeptCheck = Pick<IReferenceIssueCheck, 'line' | 'savedLine' | 'isDraft'>;

const isUnchanged = (
  { line, savedLine }: TKeptCheck,
  fields: readonly TLineReferenceField[],
): boolean => savedLine !== undefined && fields.every((field) => savedLine[field] === line[field]);

/**
 * "Sửa ô khác thì giữ nguyên và lưu được" (quy-tac, Điều kiện sửa và hủy): what a line in the books
 * already said is not asked again. A draft has to choose again, before it is saved or posted.
 */
export const isKeptOnBooks = (check: TKeptCheck, ...fields: TLineReferenceField[]): boolean =>
  !check.isDraft && isUnchanged(check, fields);

type TCatalogField = Exclude<TLineReferenceField, 'accountId' | 'partnerId' | 'employeeId'>;

const composeInactiveIssue = (field: string, reference: string | null): TLineIssue => ({
  code: EJournalIssueCode.LineReferenceInactive,
  severity: EJournalIssueSeverity.Error,
  field,
  params: { reference },
});

/**
 * FIN-03 QT-11: a partner out of use is not chosen anew. One chosen before is kept, on a draft too:
 * it is saved and posted. Not so one deleted since, which is no partner any more (UC 4.8): a draft
 * that names it has to choose another.
 */
const findPartnerIssues = (check: IReferenceIssueCheck): TLineIssue[] => {
  const { partnerId } = check.line;
  if (partnerId === null) {
    return [];
  }
  const partner = check.references.partners.get(partnerId);
  const isKept =
    partner === undefined ? isKeptOnBooks(check, 'partnerId') : isUnchanged(check, ['partnerId']);
  return isKept || partner?.status === EPartnerStatus.Active
    ? []
    : [composeInactiveIssue('partnerId', partner?.code ?? null)];
};

/**
 * UC 4.2, 4e. A record that is not found, or is of another company, is no more usable than one out
 * of use. `keptWith`: the fields that must be unchanged too for the value to count as kept.
 */
const findCatalogIssues = <TRow extends { code: string }>(
  check: IReferenceIssueCheck,
  field: TCatalogField,
  rows: ReadonlyMap<string, TRow>,
  isUsable: (row: TRow) => boolean,
  keptWith: TLineReferenceField[] = [],
): TLineIssue[] => {
  const id = check.line[field];
  const row = id === null ? undefined : rows.get(id);
  const isUsableNow = id === null || (row !== undefined && isUsable(row));
  return isUsableNow || isKeptOnBooks(check, field, ...keptWith)
    ? []
    : [composeInactiveIssue(field, row?.code ?? null)];
};

/**
 * QT-12 b (exception 4c): an employee of another company is absent from the references. One who
 * has resigned can still be named (Bảng 4.2b row 5).
 */
const findEmployeeIssues = (check: IReferenceIssueCheck): TLineIssue[] => {
  const { employeeId } = check.line;
  const isUsable = employeeId === null || check.references.employees.has(employeeId);
  return issueIf(!isUsable && !isKeptOnBooks(check, 'employeeId'), {
    code: EJournalIssueCode.LineEmployeeNotInCompany,
    severity: EJournalIssueSeverity.Error,
    field: 'employeeId',
  });
};

/**
 * FIN-02 4.15 3d (QT-40 b): a project in progress without a customer is internal, never named on a
 * line. A closed one is already out of use.
 */
const findInternalProjectIssues = (check: IReferenceIssueCheck): TLineIssue[] => {
  const { projectId } = check.line;
  const project = projectId === null ? undefined : check.references.projects.get(projectId);
  const isInternal =
    project?.status === ProjectStatus.IN_PROGRESS && project.customerPartnerId === null;
  return issueIf(isInternal && !isKeptOnBooks(check, 'projectId'), {
    code: EJournalIssueCode.ProjectWithoutCustomer,
    severity: EJournalIssueSeverity.Error,
    field: 'projectId',
    params: { reference: project?.code ?? null },
  });
};

/** What the line points to is in use, at the company of the entry (UC 4.2, 4c and 4e). */
export const findReferenceIssues = (check: IReferenceIssueCheck): TLineIssue[] => {
  const { departments, expenseItems, projects, projectSubItems, cashSources } = check.references;
  const { projectId } = check.line;
  return [
    ...findPartnerIssues(check),
    ...findEmployeeIssues(check),
    ...findCatalogIssues(
      check,
      'departmentId',
      departments,
      ({ status }) => status === EDepartmentStatus.Active,
    ),
    ...findCatalogIssues(
      check,
      'expenseItemId',
      expenseItems,
      ({ status }) => status === ExpenseItemStatus.ACTIVE,
    ),
    ...findCatalogIssues(
      check,
      'projectId',
      projects,
      ({ status }) => status === ProjectStatus.IN_PROGRESS,
    ),
    ...findInternalProjectIssues(check),
    // A sub-item is of one project (FIN-02 QT-40 c): it is kept only while the project is. One
    // whose cost type stopped is not named anew (FIN-02 4.15 1g).
    ...findCatalogIssues(
      check,
      'projectItemId',
      projectSubItems,
      (subItem) =>
        subItem.status === CatalogStatus.ACTIVE &&
        subItem.costTypeStatus === ExpenseItemStatus.ACTIVE &&
        subItem.projectId === projectId,
      ['projectId'],
    ),
    ...findCatalogIssues(
      check,
      'fundSourceId',
      cashSources,
      ({ status }) => status === CashSourceStatus.ACTIVE,
    ),
  ];
};
