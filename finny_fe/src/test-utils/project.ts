import { ECatalogStatus, EExpenseItemStatus, EExpenseNature, EProjectStatus } from '@finny/shared';

import type {
  IProject,
  IProjectCostType,
  IProjectDetail,
  IProjectFormOptions,
  IProjectSubItem,
} from '@finny/shared';

/** Customer An Phát, active. */
export const AN_PHAT = { id: 'p-an-phat', code: 'AP', name: 'Công ty CP An Phát' };

/** A user active at the company. */
export const DEV_LEAD = { id: 'u-dev', fullName: 'Trưởng bộ phận phát triển', isResigned: false };

/** DA-2027-01 of An Phát, in progress, not used. */
export const makeProject = (overrides: Partial<IProject> = {}): IProject => ({
  id: 'a1b2c3d4-0000-4000-8000-000000000001',
  code: 'DA-2027-01',
  name: 'Xây dựng cổng thông tin khách hàng An Phát',
  customer: AN_PHAT,
  manager: DEV_LEAD,
  startDate: '2027-01-04',
  endDate: '2027-06-30',
  status: EProjectStatus.InProgress,
  isUsed: false,
  updatedAt: '2027-01-04T02:00:00.000Z',
  ...overrides,
});

/** DV-NGOAI: active, deductible, a contract required. */
export const makeCostType = (overrides: Partial<IProjectCostType> = {}): IProjectCostType => ({
  id: 'e-dv-ngoai',
  code: 'DV-NGOAI',
  name: 'Dịch vụ thuê ngoài',
  status: EExpenseItemStatus.Active,
  isDeductible: true,
  deductionCondition: null,
  requiredDocuments: ['Hợp đồng'],
  ...overrides,
});

/** GD "Thiết kế giao diện", active, not used. */
export const makeSubItem = (overrides: Partial<IProjectSubItem> = {}): IProjectSubItem => ({
  id: 's-gd',
  code: 'GD',
  name: 'Thiết kế giao diện',
  costType: makeCostType(),
  status: ECatalogStatus.Active,
  isUsed: false,
  updatedAt: '2027-01-05T02:00:00.000Z',
  ...overrides,
});

export const makeProjectDetail = (overrides: Partial<IProjectDetail> = {}): IProjectDetail => ({
  ...makeProject(),
  subItems: [makeSubItem()],
  ...overrides,
});

/** The choices of the forms: An Phát, the dev lead, DV-NGOAI and CT-PHI (not deductible). */
export const makeProjectFormOptions = (
  overrides: Partial<IProjectFormOptions> = {},
): IProjectFormOptions => ({
  customers: [AN_PHAT],
  managers: [DEV_LEAD],
  costTypes: [
    makeCostType(),
    makeCostType({
      id: 'e-ct-phi',
      code: 'CT-PHI',
      name: 'Chi phí tiếp khách',
      isDeductible: false,
      deductionCondition: 'Không có hóa đơn hợp lệ',
      requiredDocuments: [],
    }),
  ],
  projectCost: {
    code: 'CP-DUAN',
    name: 'Chi phí cho dự án',
    nature: EExpenseNature.DirectService,
    suggestedAccount: { code: '154', name: 'Chi phí sản xuất, kinh doanh dở dang' },
  },
  ...overrides,
});
