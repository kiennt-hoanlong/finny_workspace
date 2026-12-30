import { ExpenseItem, Project, ProjectSubItem } from '@prisma/client';
import { PROJECT_COST_EXPENSE_ITEM_CODE } from '../../src/modules/journal/ledger-catalog.rules';
import { ITestApp } from './app';

/** "Chi phí cho dự án" and a project of the company with one sub-item. */
export interface IProjectCost {
  item: ExpenseItem;
  project: Project;
  subItem: ProjectSubItem;
}

/** `isDeductible`: of the cost type of the sub-item. The item itself always is. */
export const addProjectCost = async (
  app: ITestApp,
  { companyId, userId }: { companyId: string; userId: string },
  { isDeductible }: { isDeductible: boolean },
): Promise<IProjectCost> => {
  const by = { createdById: userId, updatedById: userId };
  const customer = await app.prisma.partner.create({
    data: { code: 'KH00077', name: 'Công ty Đại Dương', isCustomer: true, ...by },
  });
  const active = { nature: 'DIRECT_SERVICE', status: 'ACTIVE' } as const;
  const group = await app.prisma.expenseItem.create({
    data: { ...active, code: 'CP', name: 'Chi phí dự án', nameFold: 'chi phi du an', level: 1 },
  });
  const item = await app.prisma.expenseItem.create({
    data: {
      ...active,
      code: PROJECT_COST_EXPENSE_ITEM_CODE,
      name: 'Chi phí cho dự án',
      nameFold: 'chi phi cho du an',
      parentId: group.id,
      level: 2,
    },
  });
  const costType = await app.prisma.expenseItem.create({
    data: {
      ...active,
      code: 'QUA-TANG',
      name: 'Quà tặng',
      nameFold: 'qua tang',
      parentId: group.id,
      level: 2,
      isDeductible,
    },
  });
  const project = await app.prisma.project.create({
    data: { companyId, code: 'DA-77', name: 'Ocean Park', customerPartnerId: customer.id },
  });
  const subItem = await app.prisma.projectSubItem.create({
    data: {
      projectId: project.id,
      code: 'QT',
      name: 'Quà tri ân',
      nameFold: 'qua tri an',
      costTypeId: costType.id,
    },
  });
  return { item, project, subItem };
};
