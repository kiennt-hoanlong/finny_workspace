import { EApiErrorCode, ECompanyRole, ECompanyStatus, EPermissionAction } from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  checkCompanyFields,
  computeCompanyActions,
  countDualRoleHolders,
  findChangedCompanyFields,
  findDualRoleHolders,
  ICompanyFields,
  ICompanyState,
  mayChangeCompanies,
} from './company.rules';

const { FieldRequired } = EApiErrorCode;

const CREATE: ICompanyFields = {
  code: 'X01',
  name: 'Công ty X',
  taxCode: null,
  address: null,
  parentId: 'company-hl',
  ownershipRatio: null,
  isRoot: false,
};
const everything = (): boolean => true;
const codesOf = (fields: ICompanyFields, isChecked: (key: string) => boolean = everything) =>
  checkCompanyFields(fields, isChecked).map(({ field, code }) => [field, code]);

describe('company rules', () => {
  describe('checkCompanyFields', () => {
    it('accepts a complete company', () => {
      expect(codesOf({ ...CREATE, taxCode: '0109876543-001', ownershipRatio: '100.00' })).toEqual(
        [],
      );
    });

    it('names every missing required field at once (4a)', () => {
      expect(codesOf({ ...CREATE, code: '  ', name: '' })).toEqual([
        ['code', FieldRequired],
        ['name', FieldRequired],
      ]);
      expect(codesOf({ ...CREATE, code: undefined, name: null })).toEqual([
        ['code', FieldRequired],
        ['name', FieldRequired],
      ]);
    });

    it.each(['010987654', '0109876543001', '01098765AB', '0109876543-01'])(
      'refuses the tax code %s (4d)',
      (taxCode) => {
        expect(codesOf({ ...CREATE, taxCode })).toEqual([
          ['taxCode', EApiErrorCode.CompanyTaxCodeInvalid],
        ]);
      },
    );

    it.each(['100.01', '92.005', '49.999', 'abc', '-5', '92,5'])(
      'refuses the ownership ratio %s without rounding it (4c, QT-15 e f)',
      (ownershipRatio) => {
        expect(codesOf({ ...CREATE, ownershipRatio })).toEqual([
          ['ownershipRatio', EApiErrorCode.OwnershipRatioInvalid],
        ]);
      },
    );

    it.each([
      ['0', [['ownershipRatio', EApiErrorCode.OwnershipRatioTooLow]]],
      ['50', [['ownershipRatio', EApiErrorCode.OwnershipRatioTooLow]]],
      ['50.01', []],
    ])('takes a parent only above 50: %s (4c)', (ownershipRatio, expected) => {
      expect(codesOf({ ...CREATE, ownershipRatio })).toEqual(expected);
    });

    it.each(['HL 01', 'HĐ01', 'HL,01'])('refuses the code %s (4b)', (code) => {
      expect(codesOf({ ...CREATE, code })).toEqual([['code', EApiErrorCode.CompanyCodeInvalid]]);
    });

    it('refuses an address of more than 500 characters (Bảng 4.6 row 5)', () => {
      expect(codesOf({ ...CREATE, address: 'a'.repeat(500) })).toEqual([]);
      expect(codesOf({ ...CREATE, address: 'a'.repeat(501) })).toEqual([
        ['address', EApiErrorCode.CompanyAddressTooLong],
      ]);
    });

    it('refuses a company other than the root without a parent, and a ratio without one', () => {
      expect(codesOf({ ...CREATE, parentId: null, ownershipRatio: '50' })).toEqual([
        ['parentId', EApiErrorCode.CompanyParentRequired],
        ['ownershipRatio', EApiErrorCode.OwnershipRatioInvalid],
      ]);
    });

    it('refuses a parent and a ratio for the root company (QT-15 a, e)', () => {
      expect(
        codesOf({ ...CREATE, isRoot: true, parentId: 'company-mdr', ownershipRatio: '50' }),
      ).toEqual([
        ['parentId', EApiErrorCode.CompanyRootHasNoParent],
        ['ownershipRatio', EApiErrorCode.OwnershipRatioInvalid],
      ]);
      expect(codesOf({ ...CREATE, isRoot: true, parentId: null })).toEqual([]);
    });

    it('looks only at the fields it is told to (an edit checks what changed)', () => {
      const broken = { ...CREATE, taxCode: '123', ownershipRatio: '0' };

      expect(codesOf(broken, (key) => key === 'ownershipRatio')).toEqual([
        ['ownershipRatio', EApiErrorCode.OwnershipRatioTooLow],
      ]);
    });
  });

  describe('findChangedCompanyFields', () => {
    const current: ICompanyState = {
      name: 'Mindra',
      shortName: 'Mindra',
      taxCode: null,
      address: null,
      parentCompanyId: 'company-hl',
      ownershipRatio: new Prisma.Decimal('0.92'),
      chiefAccountantId: 'chief',
      legalRepId: null,
      allowDualRoles: true,
    };
    const same = {
      name: 'Mindra',
      shortName: 'Mindra',
      taxCode: null,
      address: null,
      parentId: 'company-hl',
      ownershipRatio: '92',
      chiefAccountantId: 'chief',
      legalRepresentativeId: null,
      isDualRoleAllowed: true,
    };

    it('finds nothing when the form is saved as it was opened, ratio written either way', () => {
      expect([...findChangedCompanyFields(current, same)]).toEqual([]);
      expect([...findChangedCompanyFields(current, { ...same, ownershipRatio: '92.00' })]).toEqual(
        [],
      );
    });

    it('finds every field whose value differs', () => {
      expect([
        ...findChangedCompanyFields(current, {
          ...same,
          address: '25 Duy Tân',
          ownershipRatio: '0.01',
          legalRepresentativeId: 'director',
          isDualRoleAllowed: false,
        }),
      ]).toEqual(['address', 'ownershipRatio', 'legalRepresentativeId', 'isDualRoleAllowed']);
    });

    it('counts a ratio that is not a number as changed, so that it is checked', () => {
      expect([...findChangedCompanyFields(current, { ...same, ownershipRatio: 'abc' })]).toEqual([
        'ownershipRatio',
      ]);
    });
  });

  describe('findDualRoleHolders (S1c, QT-36a b)', () => {
    const { Accountant, ChiefAccountant, Cashier, CompanyAdmin, Manager, Requester, Hr } =
      ECompanyRole;

    it('lists everyone holding a pair allowed only with dual roles, by name', () => {
      expect(
        findDualRoleHolders([
          { userId: 'qt', name: 'Quản trị viên', role: CompanyAdmin },
          { userId: 'qt', name: 'Quản trị viên', role: Manager },
          { userId: 'ktt', name: 'Kế toán trưởng', role: ChiefAccountant },
          { userId: 'ktt', name: 'Kế toán trưởng', role: Cashier },
          { userId: 'kt', name: 'Kế toán', role: Accountant },
          { userId: 'ns', name: 'Nhân sự', role: Hr },
          { userId: 'ns', name: 'Nhân sự', role: Requester },
        ]),
      ).toEqual(['Kế toán trưởng', 'Quản trị viên']);
    });

    it('lists an administrator holding the requester role too', () => {
      expect(
        findDualRoleHolders([
          { userId: 'qt', name: 'Quản trị viên', role: CompanyAdmin },
          { userId: 'qt', name: 'Quản trị viên', role: Requester },
        ]),
      ).toEqual(['Quản trị viên']);
    });
  });

  describe('countDualRoleHolders (list and detail, QT-36a)', () => {
    const { Accountant, ChiefAccountant, Cashier, CompanyAdmin, Manager, Requester } = ECompanyRole;

    it('counts each person once, even one holding two pairs', () => {
      expect(
        countDualRoleHolders(true, [
          { userId: 'qt', name: 'Quản trị viên', role: CompanyAdmin },
          { userId: 'qt', name: 'Quản trị viên', role: Manager },
          { userId: 'qt', name: 'Quản trị viên', role: Requester },
          { userId: 'qt', name: 'Quản trị viên', role: Accountant },
          { userId: 'qt', name: 'Quản trị viên', role: Cashier },
          { userId: 'ktt', name: 'Kế toán trưởng', role: ChiefAccountant },
          { userId: 'ktt', name: 'Kế toán trưởng', role: Cashier },
          { userId: 'kt', name: 'Kế toán', role: Accountant },
        ]),
      ).toBe(2);
    });

    it('counts two people sharing a name as two', () => {
      expect(
        countDualRoleHolders(true, [
          { userId: 'a', name: 'Nguyễn An', role: Accountant },
          { userId: 'a', name: 'Nguyễn An', role: Cashier },
          { userId: 'b', name: 'Nguyễn An', role: CompanyAdmin },
          { userId: 'b', name: 'Nguyễn An', role: Manager },
        ]),
      ).toBe(2);
    });

    it('counts nobody at a company that does not allow dual roles', () => {
      expect(
        countDualRoleHolders(false, [
          { userId: 'ktt', name: 'Kế toán trưởng', role: ChiefAccountant },
          { userId: 'ktt', name: 'Kế toán trưởng', role: Cashier },
        ]),
      ).toBe(0);
    });

    it('counts nobody when no one holds a pair', () => {
      expect(countDualRoleHolders(true, [])).toBe(0);
    });
  });

  describe('computeCompanyActions', () => {
    const ALL_CELLS = ['FIN-01.view', 'FIN-01.create', 'FIN-01.update', 'FIN-01.delete'];
    const input = {
      groupCells: ALL_CELLS,
      isWorkingCompanyActive: true,
      status: ECompanyStatus.Active,
      isRoot: false,
      isDualRoleAllowed: true,
    };
    const none = {
      canEdit: false,
      canUploadEvidence: false,
      canDeactivate: false,
      canReactivate: false,
    };

    it('lets the administrator at the root company edit and deactivate an active company', () => {
      expect(computeCompanyActions(input)).toEqual({
        canEdit: true,
        canUploadEvidence: true,
        canDeactivate: true,
        canReactivate: false,
      });
    });

    it('offers an evidence file only for a company that allows dual roles (Bảng 3.8)', () => {
      expect(computeCompanyActions({ ...input, isDualRoleAllowed: false })).toMatchObject({
        canEdit: true,
        canUploadEvidence: false,
      });
    });

    it('never offers to deactivate the root company (N1b)', () => {
      expect(computeCompanyActions({ ...input, isRoot: true }).canDeactivate).toBe(false);
    });

    it('only offers to reactivate an inactive company (S1e)', () => {
      expect(computeCompanyActions({ ...input, status: ECompanyStatus.Inactive })).toEqual({
        ...none,
        canReactivate: true,
      });
    });

    it('offers nothing to anyone else, or from an inactive working company (2a, QT-16.2)', () => {
      expect(computeCompanyActions({ ...input, groupCells: [] })).toEqual(none);
      expect(computeCompanyActions({ ...input, isWorkingCompanyActive: false })).toEqual(none);
    });

    it('leaves only the reactivation from an inactive working company (QT-16.2 a, QT-32 b)', () => {
      const inside = { ...input, isWorkingCompanyActive: false, status: ECompanyStatus.Inactive };

      expect(computeCompanyActions(inside)).toEqual({ ...none, canReactivate: true });
      expect(computeCompanyActions({ ...inside, groupCells: [] })).toEqual(none);
    });

    it('follows the Update and Delete cells of FIN-01 (UC 4.6 actors, QT-40 b)', () => {
      const withoutDelete = ['FIN-01.view', 'FIN-01.create', 'FIN-01.update'];
      const withoutUpdate = ['FIN-01.view', 'FIN-01.create', 'FIN-01.delete'];

      expect(computeCompanyActions({ ...input, groupCells: withoutDelete })).toEqual({
        ...none,
        canEdit: true,
        canUploadEvidence: true,
      });
      expect(
        computeCompanyActions({
          ...input,
          groupCells: withoutDelete,
          status: ECompanyStatus.Inactive,
        }),
      ).toEqual(none);
      expect(computeCompanyActions({ ...input, groupCells: withoutUpdate })).toEqual({
        ...none,
        canDeactivate: true,
      });
      expect(
        computeCompanyActions({ ...input, groupCells: ['FIN-01.update', 'FIN-01.delete'] }),
      ).toEqual(none);
    });
  });

  describe('mayChangeCompanies', () => {
    it('needs the cell, with View, and an active working company', () => {
      const cells = ['FIN-01.view', 'FIN-01.create'];

      expect(mayChangeCompanies(cells, true, EPermissionAction.Create)).toBe(true);
      expect(mayChangeCompanies(cells, false, EPermissionAction.Create)).toBe(false);
      expect(mayChangeCompanies(cells, true, EPermissionAction.Delete)).toBe(false);
      expect(mayChangeCompanies(['FIN-01.create'], true, EPermissionAction.Create)).toBe(false);
    });
  });
});
