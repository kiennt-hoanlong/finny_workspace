import {
  IProject,
  IProjectCostType,
  IProjectCustomer,
  IProjectManager,
  IProjectSubItem,
} from '@finny/shared';
import { EmployeeStatus, Prisma, UserStatus } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { ICostTypeFacts, IProjectFacts, ISubItemFacts } from './project.rules';

const MANAGER_SELECT = {
  id: true,
  name: true,
  status: true,
  employees: { where: { status: EmployeeStatus.ACTIVE }, select: { companyId: true } },
} satisfies Prisma.UserSelect;

const CUSTOMER_SELECT = { id: true, code: true, name: true } satisfies Prisma.PartnerSelect;

/** The columns of a project, its customer and manager, and whether a journal line names it. */
export const PROJECT_SELECT = {
  id: true,
  companyId: true,
  code: true,
  name: true,
  customerPartnerId: true,
  managerUserId: true,
  startDate: true,
  endDate: true,
  status: true,
  updatedAt: true,
  customerPartner: { select: { ...CUSTOMER_SELECT, mergedInto: { select: CUSTOMER_SELECT } } },
  manager: { select: MANAGER_SELECT },
  _count: { select: { journalEntryLines: true } },
} satisfies Prisma.ProjectSelect;

export type TProjectRow = Prisma.ProjectGetPayload<{ select: typeof PROJECT_SELECT }>;

export const COST_TYPE_SELECT = {
  id: true,
  code: true,
  name: true,
  level: true,
  status: true,
  isDeductible: true,
  deductionCondition: true,
  documents: {
    where: { isRequired: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: { name: true },
  },
} satisfies Prisma.ExpenseItemSelect;

export type TCostTypeRow = Prisma.ExpenseItemGetPayload<{ select: typeof COST_TYPE_SELECT }>;

export const SUB_ITEM_SELECT = {
  id: true,
  projectId: true,
  code: true,
  name: true,
  status: true,
  costTypeId: true,
  updatedAt: true,
  costType: { select: COST_TYPE_SELECT },
  _count: { select: { journalEntryLines: true } },
} satisfies Prisma.ProjectSubItemSelect;

export type TSubItemRow = Prisma.ProjectSubItemGetPayload<{ select: typeof SUB_ITEM_SELECT }>;

/**
 * Bảng 4.15 dòng 4: the customer a project shows, the partner kept when it was merged since. One
 * step is enough: a merge moves the partners merged earlier along (FIN-03 QT-13.5).
 */
export const toCustomerView = ({
  customerPartner,
}: Pick<TProjectRow, 'customerPartner'>): IProjectCustomer | null => {
  if (!customerPartner) {
    return null;
  }
  const { id, code, name } = customerPartner.mergedInto ?? customerPartner;
  return { id, code, name };
};

/** Bảng 4.15 dòng 5: locked, or no longer working at the company of the project. */
const toManagerView = (
  manager: NonNullable<TProjectRow['manager']>,
  companyId: string,
): IProjectManager => ({
  id: manager.id,
  fullName: manager.name,
  isResigned:
    manager.status !== UserStatus.ACTIVE ||
    !manager.employees.some((employee) => employee.companyId === companyId),
});

export const toProjectFacts = (row: TProjectRow): IProjectFacts => ({
  code: row.code,
  status: row.status,
  customerPartnerId: row.customerPartnerId,
  isUsed: row._count.journalEntryLines > 0,
});

export const toProjectView = (row: TProjectRow): IProject => ({
  id: row.id,
  code: row.code,
  name: row.name,
  customer: toCustomerView(row),
  manager: row.manager && toManagerView(row.manager, row.companyId),
  startDate: row.startDate && fromDateColumn(row.startDate),
  endDate: row.endDate && fromDateColumn(row.endDate),
  status: row.status,
  isUsed: row._count.journalEntryLines > 0,
  updatedAt: row.updatedAt.toISOString(),
});

export const toCostTypeFacts = (row: TCostTypeRow): ICostTypeFacts => ({
  code: row.code,
  name: row.name,
  level: row.level,
  status: row.status,
});

/**
 * Bảng 4.15b dòng 7: a deductible cost type gives its required documents; one that is not gives
 * the reason why, and no required document (QT-41 b).
 */
export const toCostTypeView = (row: TCostTypeRow): IProjectCostType => ({
  id: row.id,
  code: row.code,
  name: row.name,
  status: row.status,
  isDeductible: row.isDeductible,
  deductionCondition: row.isDeductible ? null : row.deductionCondition,
  requiredDocuments: row.isDeductible ? row.documents.map((document) => document.name) : [],
});

export const toSubItemFacts = (row: TSubItemRow): ISubItemFacts => ({
  code: row.code,
  name: row.name,
  status: row.status,
  isUsed: row._count.journalEntryLines > 0,
});

export const toSubItemView = (row: TSubItemRow): IProjectSubItem => ({
  id: row.id,
  code: row.code,
  name: row.name,
  costType: toCostTypeView(row.costType),
  status: row.status,
  isUsed: row._count.journalEntryLines > 0,
  updatedAt: row.updatedAt.toISOString(),
});
