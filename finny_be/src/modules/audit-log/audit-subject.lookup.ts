import { EAuditAction, EAuditObjectType } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { readSubjectLabel } from './audit-subject.rules';

type TSubjectRow = Record<string, unknown> | null;
type TSubjectFinder = (tx: Prisma.TransactionClient, id: string) => Promise<TSubjectRow>;

const CODE_AND_NAME = { code: true, name: true } as const;

/**
 * Where the fields of `SUBJECT_NAMING` are read for a record that still exists, by its id. A kind
 * named there and missing here is named by its audit values only.
 */
const FINDERS: Partial<Record<EAuditObjectType, TSubjectFinder>> = {
  [EAuditObjectType.User]: (tx, id) =>
    tx.user.findUnique({ where: { id }, select: { name: true } }),
  [EAuditObjectType.Company]: (tx, id) =>
    tx.company.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.CompanyDualRoleEvidence]: (tx, id) =>
    tx.companyDualRoleEvidence.findUnique({ where: { id }, select: { fileName: true } }),
  [EAuditObjectType.Department]: (tx, id) =>
    tx.department.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.Employee]: (tx, id) =>
    tx.employee.findUnique({ where: { id }, select: { code: true, fullName: true } }),
  [EAuditObjectType.Partner]: (tx, id) =>
    tx.partner.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.PartnerAlias]: (tx, id) =>
    tx.partnerAlias.findUnique({ where: { id }, select: { name: true } }),
  [EAuditObjectType.PartnerGroup]: (tx, id) =>
    tx.partnerGroup.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.PartnerImport]: (tx, id) =>
    tx.partnerImport.findUnique({ where: { id }, select: { fileName: true } }),
  [EAuditObjectType.Account]: (tx, id) =>
    tx.account.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.JournalEntry]: (tx, id) =>
    tx.journalEntry.findUnique({
      where: { id },
      select: { entryNumber: true, documentNumber: true },
    }),
  [EAuditObjectType.FiscalYear]: (tx, id) =>
    tx.fiscalYear.findUnique({ where: { id }, select: { year: true } }),
  [EAuditObjectType.MisaAccount]: (tx, id) =>
    tx.misaAccount.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.Currency]: (tx, code) =>
    tx.currency.findUnique({ where: { code }, select: CODE_AND_NAME }),
  [EAuditObjectType.CashSource]: (tx, id) =>
    tx.cashSource.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.ExpenseItem]: (tx, id) =>
    tx.expenseItem.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.Project]: (tx, id) =>
    tx.project.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.ProjectSubItem]: (tx, id) =>
    tx.projectSubItem.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.VoucherType]: (tx, id) =>
    tx.voucherType.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.SampleEntry]: (tx, id) =>
    tx.sampleEntry.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.ReportLine]: (tx, id) =>
    tx.reportLine.findUnique({ where: { id }, select: CODE_AND_NAME }),
  [EAuditObjectType.StoredFile]: (tx, id) =>
    tx.storedFile.findUnique({ where: { id }, select: { fileName: true } }),
};

/**
 * Whether the record of a line is still there; `null` for a kind that is not looked up, of which
 * nothing can be said.
 */
export const subjectExists = async (
  tx: Prisma.TransactionClient,
  objectType: EAuditObjectType,
  objectId: string,
): Promise<boolean | null> => {
  const finder = FINDERS[objectType];
  return finder ? (await finder(tx, objectId)) !== null : null;
};

/** What a line says its record is, with what it needs to be named. */
export interface ISubjectOfLine {
  action: EAuditAction;
  objectType: EAuditObjectType;
  objectId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

/**
 * The code and the name a record has at the moment its line is written (FIN-21 US-02, D3): read
 * through the transaction of the change, so a rename shows the new name on its own line and the
 * old one on the lines before. A record that is gone is named by the values of the line.
 */
export const findSubjectLabel = async (
  tx: Prisma.TransactionClient,
  { action, objectType, objectId, before, after }: ISubjectOfLine,
): Promise<string | null> => {
  if (!objectId) {
    return null;
  }
  const finder = action === EAuditAction.Delete ? undefined : FINDERS[objectType];
  const row = finder ? await finder(tx, objectId) : null;
  return (
    readSubjectLabel(objectType, row) ??
    readSubjectLabel(objectType, after) ??
    readSubjectLabel(objectType, before)
  );
};
