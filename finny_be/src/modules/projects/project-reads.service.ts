import {
  EExpenseItemStatus,
  EPartnerStatus,
  IProject,
  IProjectDetail,
  IProjectFormOptions,
  IProjectSubItem,
  PROJECT_COST_ITEM_CODE,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { EmployeeStatus, Prisma, UserStatus } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import {
  COST_TYPE_SELECT,
  PROJECT_SELECT,
  SUB_ITEM_SELECT,
  toCostTypeView,
  toProjectView,
  toSubItemView,
  TProjectRow,
  TSubItemRow,
} from './project.view';

type TClient = Prisma.TransactionClient;

/** 4.15 bước 2: an active partner marked as customer (FIN-03), not deleted. */
const SELECTABLE_CUSTOMER_WHERE = {
  status: EPartnerStatus.Active,
  isCustomer: true,
  deletedAt: null,
} satisfies Prisma.PartnerWhereInput;

/**
 * Bảng 4.15 dòng 5, as the head of a department is picked (FIN-01 QT-17 d, g): an account that is
 * not locked, with a working employee record at the company.
 */
const selectableManagerWhere = (companyId: string) =>
  ({
    status: UserStatus.ACTIVE,
    employees: { some: { companyId, status: EmployeeStatus.ACTIVE } },
  }) satisfies Prisma.UserWhereInput;

/** 4.15 hạng mục con bước 1: an active expense item of level 2 other than "Chi phí cho dự án". */
const OFFERED_COST_TYPE_WHERE = {
  level: 2,
  status: EExpenseItemStatus.Active,
  code: { not: PROJECT_COST_ITEM_CODE },
} satisfies Prisma.ExpenseItemWhereInput;

/** The project of the working company; `null` when it is not there. */
export const loadProjectRow = (
  client: TClient,
  companyId: string,
  id: string,
): Promise<TProjectRow | null> =>
  client.project.findFirst({ where: { id, companyId }, select: PROJECT_SELECT });

/** The project of the working company, or not found (QT-57). */
export const findProjectRow = async (
  client: TClient,
  companyId: string,
  id: string,
): Promise<TProjectRow> => {
  const row = await loadProjectRow(client, companyId, id);
  if (!row) {
    throw new NotFoundException('Project not found');
  }
  return row;
};

/** A sub item of that project; `null` when it is not there. */
export const loadSubItemRow = (
  client: TClient,
  projectId: string,
  id: string,
): Promise<TSubItemRow | null> =>
  client.projectSubItem.findFirst({ where: { id, projectId }, select: SUB_ITEM_SELECT });

/** A sub item of that project, or not found: one of another project is never reached by it. */
export const findSubItemRow = async (
  client: TClient,
  projectId: string,
  id: string,
): Promise<TSubItemRow> => {
  const row = await loadSubItemRow(client, projectId, id);
  if (!row) {
    throw new NotFoundException('Project sub item not found');
  }
  return row;
};

export const isCustomerSelectable = async (client: TClient, partnerId: string): Promise<boolean> =>
  (await client.partner.count({ where: { id: partnerId, ...SELECTABLE_CUSTOMER_WHERE } })) > 0;

export const isManagerSelectable = async (
  client: TClient,
  companyId: string,
  userId: string,
): Promise<boolean> =>
  (await client.user.count({ where: { id: userId, ...selectableManagerWhere(companyId) } })) > 0;

/** "Danh mục › Dự án" (UC 4.15) of the working company. */
@Injectable()
export class ProjectReadsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Bước 1: every project of the company, in every status, newest start first. The list is one
   * company's, so the page filters, searches, sorts and pages it.
   */
  async findAll(user: IAuthUser): Promise<IProject[]> {
    const rows = await this.prisma.project.findMany({
      where: { companyId: workingCompanyOf(user) },
      orderBy: [{ startDate: { sort: 'desc', nulls: 'last' } }, { code: 'asc' }],
      select: PROJECT_SELECT,
    });
    return rows.map(toProjectView);
  }

  /** The page of a project: its sub items by code. */
  async findOne(user: IAuthUser, id: string): Promise<IProjectDetail> {
    const row = await findProjectRow(this.prisma, workingCompanyOf(user), id);
    const subItems = await this.prisma.projectSubItem.findMany({
      where: { projectId: id },
      orderBy: { code: 'asc' },
      select: SUB_ITEM_SELECT,
    });
    return { ...toProjectView(row), subItems: subItems.map(toSubItemView) };
  }

  async findProject(companyId: string, id: string): Promise<IProject> {
    return toProjectView(await findProjectRow(this.prisma, companyId, id));
  }

  async findSubItem(projectId: string, id: string): Promise<IProjectSubItem> {
    return toSubItemView(await findSubItemRow(this.prisma, projectId, id));
  }

  /** The choices of both forms, and what "Chi phí cho dự án" gives every sub item (Bảng 4.15b). */
  async findFormOptions(user: IAuthUser): Promise<IProjectFormOptions> {
    const companyId = workingCompanyOf(user);
    const [customers, managers, costTypes, projectCost] = await Promise.all([
      this.prisma.partner.findMany({
        where: SELECTABLE_CUSTOMER_WHERE,
        orderBy: { code: 'asc' },
        select: { id: true, code: true, name: true },
      }),
      this.prisma.user.findMany({
        where: selectableManagerWhere(companyId),
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true },
      }),
      this.prisma.expenseItem.findMany({
        where: OFFERED_COST_TYPE_WHERE,
        orderBy: { code: 'asc' },
        select: COST_TYPE_SELECT,
      }),
      // Loaded by the seed of FIN-02 (QT-38 d): never missing.
      this.prisma.expenseItem.findUniqueOrThrow({
        where: { code: PROJECT_COST_ITEM_CODE },
        select: {
          code: true,
          name: true,
          nature: true,
          suggestedAccount: { select: { code: true, name: true } },
        },
      }),
    ]);
    return {
      customers,
      managers: managers.map(({ id, name }) => ({ id, fullName: name, isResigned: false })),
      costTypes: costTypes.map(toCostTypeView),
      projectCost,
    };
  }
}
