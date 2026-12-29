import { ECatalogStatus, EExpenseItemStatus, EProjectStatus } from '@finny/shared';
import { UserStatus } from '@prisma/client';
import {
  TCostTypeRow,
  toCostTypeView,
  toProjectView,
  toSubItemView,
  TProjectRow,
  TSubItemRow,
} from './project.view';

const UPDATED_AT = new Date('2027-01-04T03:00:00Z');

const projectRow = (overrides: Partial<TProjectRow> = {}): TProjectRow => ({
  id: 'p1',
  companyId: 'mdr',
  code: 'DA-2027-01',
  name: 'Cổng thanh toán',
  customerPartnerId: 'an-phat',
  managerUserId: 'u1',
  startDate: new Date('2027-01-04T00:00:00Z'),
  endDate: null,
  status: EProjectStatus.InProgress,
  updatedAt: UPDATED_AT,
  customerPartner: { id: 'an-phat', code: 'KH0001', name: 'An Phát', mergedInto: null },
  manager: {
    id: 'u1',
    name: 'Trưởng bộ phận phát triển',
    status: UserStatus.ACTIVE,
    employees: [{ companyId: 'mdr' }],
  },
  _count: { journalEntryLines: 0, misaVersionLines: 0 },
  ...overrides,
});

const costTypeRow = (overrides: Partial<TCostTypeRow> = {}): TCostTypeRow => ({
  id: 'dv',
  code: 'DV-NGOAI',
  name: 'Dịch vụ thuê ngoài',
  level: 2,
  status: EExpenseItemStatus.Active,
  isDeductible: true,
  deductionCondition: 'Có hợp đồng',
  documents: [{ name: 'Hợp đồng' }, { name: 'Biên bản nghiệm thu' }],
  ...overrides,
});

describe('project view', () => {
  it('gives the project with its dates as calendar days', () => {
    expect(toProjectView(projectRow())).toEqual({
      id: 'p1',
      code: 'DA-2027-01',
      name: 'Cổng thanh toán',
      customer: { id: 'an-phat', code: 'KH0001', name: 'An Phát' },
      manager: { id: 'u1', fullName: 'Trưởng bộ phận phát triển', isResigned: false },
      startDate: '2027-01-04',
      endDate: null,
      status: EProjectStatus.InProgress,
      isUsed: false,
      updatedAt: UPDATED_AT.toISOString(),
    });
  });

  it('H33 shows the partner a merged customer became (Bảng 4.15 dòng 4)', () => {
    const kept = { id: 'sao-mai', code: 'KH0002', name: 'Sao Mai' };
    const merged = { id: 'an-phat', code: 'KH0001', name: 'An Phát', mergedInto: kept };

    expect(toProjectView(projectRow({ customerPartner: merged })).customer).toEqual(kept);
  });

  it('marks a project on a journal line as used, in either version of the books', () => {
    const isUsed = (journalEntryLines: number, misaVersionLines: number): boolean =>
      toProjectView(projectRow({ _count: { journalEntryLines, misaVersionLines } })).isUsed;

    expect([isUsed(2, 0), isUsed(0, 1), isUsed(0, 0)]).toEqual([true, true, false]);
  });

  it('H17 marks a manager locked, or no longer working at the company, as resigned', () => {
    const manager = projectRow().manager!;
    expect(
      toProjectView(projectRow({ manager: { ...manager, status: UserStatus.LOCKED } })).manager
        ?.isResigned,
    ).toBe(true);
    expect(
      toProjectView(projectRow({ manager: { ...manager, employees: [{ companyId: 'hl' }] } }))
        .manager?.isResigned,
    ).toBe(true);
  });

  it('gives an internal project without manager as such', () => {
    const view = toProjectView(
      projectRow({ customerPartnerId: null, customerPartner: null, manager: null }),
    );
    expect([view.customer, view.manager]).toEqual([null, null]);
  });

  it('Bảng 4.15b dòng 7: a deductible cost type gives its required documents, no reason', () => {
    expect(toCostTypeView(costTypeRow())).toEqual({
      id: 'dv',
      code: 'DV-NGOAI',
      name: 'Dịch vụ thuê ngoài',
      status: EExpenseItemStatus.Active,
      isDeductible: true,
      deductionCondition: null,
      requiredDocuments: ['Hợp đồng', 'Biên bản nghiệm thu'],
    });
  });

  it('Bảng 4.15b dòng 7: one not deductible gives the reason and no required document', () => {
    const view = toCostTypeView(
      costTypeRow({ isDeductible: false, deductionCondition: 'Chi riêng' }),
    );
    expect([view.deductionCondition, view.requiredDocuments]).toEqual(['Chi riêng', []]);
  });

  it('gives a sub item with its cost type and whether it is used', () => {
    const row: TSubItemRow = {
      id: 's1',
      projectId: 'p1',
      code: 'GD',
      name: 'Thiết kế giao diện',
      status: ECatalogStatus.Active,
      costTypeId: 'dv',
      updatedAt: UPDATED_AT,
      costType: costTypeRow({ status: EExpenseItemStatus.Inactive }),
      _count: { journalEntryLines: 1, misaVersionLines: 0 },
    };
    expect(toSubItemView(row)).toEqual({
      id: 's1',
      code: 'GD',
      name: 'Thiết kế giao diện',
      costType: toCostTypeView(row.costType),
      status: ECatalogStatus.Active,
      isUsed: true,
      updatedAt: UPDATED_AT.toISOString(),
    });
  });
});
