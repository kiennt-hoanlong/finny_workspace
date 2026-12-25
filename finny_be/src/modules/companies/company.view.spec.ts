import { ECompanyRole, ECompanyStatus } from '@finny/shared';
import { toCompanyDetail, toCompanyListItem } from './company.view';

const { CompanyAdmin, Manager, ChiefAccountant, Cashier } = ECompanyRole;

const PAIRS = [
  { userId: 'qt', role: CompanyAdmin, user: { name: 'Quản trị viên' } },
  { userId: 'qt', role: Manager, user: { name: 'Quản trị viên' } },
  { userId: 'ktt', role: ChiefAccountant, user: { name: 'Kế toán trưởng' } },
  { userId: 'ktt', role: Cashier, user: { name: 'Kế toán trưởng' } },
];

const LIST_ROW = {
  id: 'company-mdr',
  code: 'MDR',
  name: 'Mindra',
  taxCode: null,
  parentCompany: { id: 'company-hl', code: 'HL', name: 'Hoàn Long' },
  ownershipRatio: null,
  allowDualRoles: true,
  status: ECompanyStatus.Active,
};

const withFiles = (count: number) => ({ ...LIST_ROW, _count: { dualRoleEvidences: count } });

const DETAIL_ROW = {
  ...LIST_ROW,
  shortName: null,
  address: 'Hà Nội',
  parentCompanyId: 'company-hl',
  chiefAccountant: null,
  legalRep: { id: 'user-gd', name: 'Giám đốc Mindra' },
  updatedAt: new Date('2027-01-05T02:15:00.000Z'),
  userRoles: PAIRS,
  dualRoleEvidences: [],
};

const ACTIONS = {
  canEdit: true,
  canUploadEvidence: true,
  canDeactivate: true,
  canReactivate: false,
};

describe('company view', () => {
  it('the list answers how many people hold a pair of roles only dual roles allow', () => {
    const holdings = PAIRS.map(({ userId, role, user }) => ({ userId, role, name: user.name }));

    expect(toCompanyListItem(withFiles(1), holdings)).toEqual({
      id: 'company-mdr',
      code: 'MDR',
      name: 'Mindra',
      taxCode: null,
      parent: { id: 'company-hl', code: 'HL', name: 'Hoàn Long' },
      ownershipRatio: null,
      isDualRoleAllowed: true,
      dualRoleHolderCount: 2,
      isEvidenceMissing: false,
      status: ECompanyStatus.Active,
    });
    expect(toCompanyListItem({ ...withFiles(0), allowDualRoles: false }, holdings)).toMatchObject({
      dualRoleHolderCount: 0,
      isEvidenceMissing: false,
    });
    expect(toCompanyListItem(withFiles(0), holdings).isEvidenceMissing).toBe(true);
  });

  it('the detail answers the same count, and not the roles it was computed from', () => {
    const detail = toCompanyDetail(DETAIL_ROW, ACTIONS);

    expect(detail).toMatchObject({
      address: 'Hà Nội',
      legalRepresentative: { id: 'user-gd', name: 'Giám đốc Mindra' },
      dualRoleHolderCount: 2,
    });
    expect(detail).not.toHaveProperty('userRoles');
    expect(
      toCompanyDetail({ ...DETAIL_ROW, allowDualRoles: false }, ACTIONS).dualRoleHolderCount,
    ).toBe(0);
  });
});
