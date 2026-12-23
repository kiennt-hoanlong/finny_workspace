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

export interface IReferenceIssueCheck {
  line: TLineReferenceValues;
  references: ILineReferences;
  /** The same line as it was saved before, when a draft is saved again. */
  savedLine: TLineReferenceValues | undefined;
}

/**
 * A value picked now must be one the form offers (UC 4.2 exceptions 4a, 4b, 4d). One the saved line
 * already had is kept when something else changes: the draft is saved, and posting will refuse it
 * (data-design 5.1, M-08).
 */
export const severityOfChoice = (
  { line, savedLine }: Pick<IReferenceIssueCheck, 'line' | 'savedLine'>,
  ...fields: TLineReferenceField[]
): EJournalIssueSeverity =>
  savedLine !== undefined && fields.every((field) => savedLine[field] === line[field])
    ? EJournalIssueSeverity.Warning
    : EJournalIssueSeverity.Error;

type TCatalogField = Exclude<TLineReferenceField, 'accountId' | 'employeeId'>;

/**
 * A record that is not found, or is of another company, is no more usable than one out of use.
 * `keptWith`: the fields that must be unchanged too for the value to count as kept.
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
  if (id === null || (row !== undefined && isUsable(row))) {
    return [];
  }
  return [
    {
      code: EJournalIssueCode.LineReferenceInactive,
      severity: severityOfChoice(check, field, ...keptWith),
      field,
      params: { reference: row?.code ?? null },
    },
  ];
};

/**
 * QT-12 b (exception 4c): an employee of another company is absent from the references. One who
 * has resigned can still be named (Bảng 4.2b row 5).
 */
const findEmployeeIssues = (check: IReferenceIssueCheck): TLineIssue[] => {
  const { employeeId } = check.line;
  return employeeId === null || check.references.employees.has(employeeId)
    ? []
    : [
        {
          code: EJournalIssueCode.LineEmployeeNotInCompany,
          severity: severityOfChoice(check, 'employeeId'),
          field: 'employeeId',
        },
      ];
};

/**
 * FIN-02 4.15 3d (QT-40 b): a project in progress without a customer is internal, never named on a
 * line. A closed one is already out of use.
 */
const findInternalProjectIssues = (check: IReferenceIssueCheck): TLineIssue[] => {
  const { projectId } = check.line;
  const project = projectId === null ? undefined : check.references.projects.get(projectId);
  return project?.status === ProjectStatus.IN_PROGRESS && project.customerPartnerId === null
    ? [
        {
          code: EJournalIssueCode.ProjectWithoutCustomer,
          severity: severityOfChoice(check, 'projectId'),
          field: 'projectId',
          params: { reference: project.code },
        },
      ]
    : [];
};

/**
 * What the line points to is in use, at the company of the entry (UC 4.2 exception 4b; a draft that
 * names what went out of use is refused at posting, M-08).
 */
export const findReferenceIssues = (check: IReferenceIssueCheck): TLineIssue[] => {
  const { partners, departments, expenseItems, projects, projectSubItems, cashSources } =
    check.references;
  const { projectId } = check.line;
  return [
    ...findCatalogIssues(
      check,
      'partnerId',
      partners,
      ({ status }) => status === EPartnerStatus.Active,
    ),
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
