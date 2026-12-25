import {
  EApiErrorCode,
  ECatalogStatus,
  EExpenseItemStatus,
  EProjectStatus,
  PROJECT_COST_ITEM_CODE,
} from '@finny/shared';
import {
  findCostTypeConflict,
  findProjectCodeLock,
  findProjectClosedLock,
  findProjectDeleteConflict,
  findProjectSaveConflict,
  findSubItemCodeLock,
  findSubItemDeactivateConflict,
  findSubItemDeleteConflict,
  findSubItemEditConflict,
  findSubItemHostConflict,
  findSubItemReactivateConflict,
  findTextFieldConflict,
  ICostTypeFacts,
  IProjectFacts,
  IProjectSaveFacts,
  ISubItemFacts,
  isCustomerCleared,
  projectCustomerRequired,
  isChoiceKept,
  projectStatusChanged,
} from './project.rules';

const { InProgress, Closed } = EProjectStatus;

const project = (overrides: Partial<IProjectFacts> = {}): IProjectFacts => ({
  code: 'DA-2027-01',
  status: InProgress,
  customerPartnerId: 'an-phat',
  isUsed: false,
  ...overrides,
});

const subItem = (overrides: Partial<ISubItemFacts> = {}): ISubItemFacts => ({
  code: 'GD',
  name: 'Thiết kế giao diện',
  status: ECatalogStatus.Active,
  isUsed: false,
  ...overrides,
});

const costType = (overrides: Partial<ICostTypeFacts> = {}): ICostTypeFacts => ({
  code: 'DV-NGOAI',
  name: 'Dịch vụ thuê ngoài',
  level: 2,
  status: EExpenseItemStatus.Active,
  ...overrides,
});

const save = (overrides: Partial<IProjectSaveFacts> = {}): IProjectSaveFacts => ({
  startDate: '2027-01-04',
  endDate: '2027-06-30',
  customer: { isKept: false, isSelectable: true },
  manager: { isKept: false, isSelectable: true },
  ...overrides,
});

const refused = (code: EApiErrorCode, mentions: string[] = []) => ({ code, mentions });

describe('project rules', () => {
  describe('findProjectSaveConflict', () => {
    it('saves a project with both dates in order', () => {
      expect(findProjectSaveConflict(save())).toBeNull();
    });

    it('R05 3b refuses an end before the start', () => {
      expect(
        findProjectSaveConflict(save({ startDate: '2027-01-05', endDate: '2027-01-04' })),
      ).toEqual(refused(EApiErrorCode.ProjectEndBeforeStart));
    });

    it('E07 takes an end on the start day, or one date alone', () => {
      expect(findProjectSaveConflict(save({ endDate: '2027-01-04' }))).toBeNull();
      expect(findProjectSaveConflict(save({ startDate: null }))).toBeNull();
      expect(findProjectSaveConflict(save({ endDate: null }))).toBeNull();
      expect(findProjectSaveConflict(save({ startDate: null, endDate: null }))).toBeNull();
    });

    it('R10 refuses a new customer that is not an active customer', () => {
      expect(
        findProjectSaveConflict(save({ customer: { isKept: false, isSelectable: false } })),
      ).toEqual(refused(EApiErrorCode.ProjectCustomerNotSelectable));
    });

    it('E12 QT-02 b keeps the customer the project has, even stopped', () => {
      expect(
        findProjectSaveConflict(save({ customer: { isKept: true, isSelectable: false } })),
      ).toBeNull();
    });

    it('R11 refuses a new manager who is not active at the company', () => {
      expect(
        findProjectSaveConflict(save({ manager: { isKept: false, isSelectable: false } })),
      ).toEqual(refused(EApiErrorCode.ProjectManagerNotSelectable));
    });

    it('H17 keeps the manager the project has, even resigned', () => {
      expect(
        findProjectSaveConflict(save({ manager: { isKept: true, isSelectable: false } })),
      ).toBeNull();
    });

    it('3b comes before the customer and the manager', () => {
      expect(
        findProjectSaveConflict(
          save({
            startDate: '2027-01-05',
            endDate: '2027-01-04',
            customer: { isKept: false, isSelectable: false },
          }),
        )?.code,
      ).toBe(EApiErrorCode.ProjectEndBeforeStart);
    });
  });

  describe('isChoiceKept', () => {
    it('counts nothing chosen, or the value the record already has, as kept', () => {
      expect(isChoiceKept(null, 'a')).toBe(true);
      expect(isChoiceKept('a', 'a')).toBe(true);
      expect(isChoiceKept('b', 'a')).toBe(false);
      expect(isChoiceKept('b', null)).toBe(false);
    });
  });

  describe('findProjectCodeLock', () => {
    it('R14 QT-93 h refuses a new code for a used project', () => {
      expect(findProjectCodeLock(project({ isUsed: true }), 'DA-2027-09')).toEqual(
        refused(EApiErrorCode.ProjectCodeLocked),
      );
    });

    it('E15 lets a used project keep its code, and an unused one change it', () => {
      expect(findProjectCodeLock(project({ isUsed: true }), 'DA-2027-01')).toBeNull();
      expect(findProjectCodeLock(project(), 'DA-2027-09')).toBeNull();
    });
  });

  describe('isCustomerCleared', () => {
    it.each([
      ['takes the customer away', 'kh-1', null, true],
      ['changes to another customer', 'kh-1', 'kh-2', false],
      ['keeps an internal project internal', null, null, false],
      ['gives an internal project a customer', null, 'kh-1', false],
    ])('a save that %s', (_case, current, sent, expected) => {
      expect(isCustomerCleared(current, sent)).toBe(expected);
    });

    it('R17 the refusal names the project', () => {
      expect(projectCustomerRequired(project())).toEqual(
        refused(EApiErrorCode.ProjectCustomerRequired, ['DA-2027-01']),
      );
    });
  });

  describe('projectStatusChanged', () => {
    it('R31, R32 QT-93 e names the project and the status it is in now', () => {
      expect(projectStatusChanged(project({ status: Closed }))).toEqual(
        refused(EApiErrorCode.ProjectStatusChanged, ['DA-2027-01', Closed]),
      );
    });
  });

  describe('findProjectDeleteConflict', () => {
    it('R13 5a refuses to delete a used project', () => {
      expect(findProjectDeleteConflict(project({ isUsed: true }))).toEqual(
        refused(EApiErrorCode.ProjectInUse),
      );
    });

    it('H07 deletes an unused one, closed or not', () => {
      expect(findProjectDeleteConflict(project())).toBeNull();
      expect(findProjectDeleteConflict(project({ status: Closed }))).toBeNull();
    });
  });

  describe('findSubItemHostConflict', () => {
    it('H08 takes sub items under a project in progress with a customer', () => {
      expect(findSubItemHostConflict(project())).toBeNull();
    });

    it('R19 1c refuses a closed project', () => {
      expect(findSubItemHostConflict(project({ status: Closed }))).toEqual(
        refused(EApiErrorCode.ProjectClosed, ['DA-2027-01']),
      );
    });

    it('R20 1d refuses an internal project', () => {
      expect(findSubItemHostConflict(project({ customerPartnerId: null }))).toEqual(
        refused(EApiErrorCode.ProjectInternal, ['DA-2027-01']),
      );
    });

    it('answers 1c for a project both closed and internal', () => {
      expect(
        findSubItemHostConflict(project({ status: Closed, customerPartnerId: null }))?.code,
      ).toBe(EApiErrorCode.ProjectClosed);
    });
  });

  describe('findCostTypeConflict', () => {
    it('H08 takes an active item of level 2', () => {
      expect(findCostTypeConflict(costType(), true)).toBeNull();
    });

    it('R22 1e refuses no cost type', () => {
      expect(findCostTypeConflict(null, true)).toEqual(
        refused(EApiErrorCode.ProjectSubItemCostTypeRequired),
      );
    });

    it('R25 1h refuses "Chi phí cho dự án"', () => {
      expect(findCostTypeConflict(costType({ code: PROJECT_COST_ITEM_CODE }), true)).toEqual(
        refused(EApiErrorCode.ProjectSubItemCostTypeNotItem),
      );
    });

    it('R26 1h refuses a group of level 1, even when it is active', () => {
      expect(findCostTypeConflict(costType({ code: 'VP', level: 1 }), true)).toEqual(
        refused(EApiErrorCode.ProjectSubItemCostTypeNotItem),
      );
    });

    it('R23, R24 1f refuses a stopped or not activated item, naming it and its status', () => {
      expect(findCostTypeConflict(costType({ status: EExpenseItemStatus.Inactive }), true)).toEqual(
        refused(EApiErrorCode.ProjectSubItemCostTypeNotActive, [
          'DV-NGOAI',
          'Dịch vụ thuê ngoài',
          EExpenseItemStatus.Inactive,
        ]),
      );
      expect(
        findCostTypeConflict(costType({ status: EExpenseItemStatus.NotActivated }), true)?.mentions,
      ).toEqual(['DV-NGOAI', 'Dịch vụ thuê ngoài', EExpenseItemStatus.NotActivated]);
    });

    it('H19 1g keeps a stopped cost type the sub item already has', () => {
      expect(
        findCostTypeConflict(costType({ status: EExpenseItemStatus.Inactive }), false),
      ).toBeNull();
    });

    it('checks 1h before 1f', () => {
      expect(
        findCostTypeConflict(costType({ level: 1, status: EExpenseItemStatus.Inactive }), true)
          ?.code,
      ).toBe(EApiErrorCode.ProjectSubItemCostTypeNotItem);
    });
  });

  describe('findSubItemCodeLock', () => {
    it('R38 QT-93 h refuses a new code for a used sub item', () => {
      expect(findSubItemCodeLock(subItem({ isUsed: true }), 'GD2')).toEqual(
        refused(EApiErrorCode.ProjectSubItemCodeLocked),
      );
    });

    it('E16 lets a used sub item keep its code, and an unused one change it', () => {
      expect(findSubItemCodeLock(subItem({ isUsed: true }), 'GD')).toBeNull();
      expect(findSubItemCodeLock(subItem(), 'GD2')).toBeNull();
    });
  });

  describe('findSubItemDeactivateConflict', () => {
    it('H11 stops an active sub item', () => {
      expect(findSubItemDeactivateConflict(subItem({ isUsed: true }))).toBeNull();
    });

    it('R33 QT-93 e refuses a sub item already stopped, naming it and its status', () => {
      expect(findSubItemDeactivateConflict(subItem({ status: ECatalogStatus.Inactive }))).toEqual(
        refused(EApiErrorCode.ProjectSubItemStatusChanged, [
          'Thiết kế giao diện',
          ECatalogStatus.Inactive,
        ]),
      );
    });
  });

  describe('findSubItemReactivateConflict', () => {
    const stopped = subItem({ status: ECatalogStatus.Inactive });

    it('H13 uses a stopped sub item again under a project in progress', () => {
      expect(findSubItemReactivateConflict(stopped, project())).toBeNull();
    });

    it('R33 refuses a sub item in use', () => {
      expect(findSubItemReactivateConflict(subItem(), project())).toEqual(
        refused(EApiErrorCode.ProjectSubItemStatusChanged, [
          'Thiết kế giao diện',
          ECatalogStatus.Active,
        ]),
      );
    });

    it('R35 1c refuses under a closed project', () => {
      expect(findSubItemReactivateConflict(stopped, project({ status: Closed }))).toEqual(
        refused(EApiErrorCode.ProjectClosed, ['DA-2027-01']),
      );
    });
  });

  describe('findSubItemDeleteConflict', () => {
    it('H12 deletes an unused sub item', () => {
      expect(findSubItemDeleteConflict(subItem())).toBeNull();
    });

    it('R34 refuses a used one, naming its code', () => {
      expect(findSubItemDeleteConflict(subItem({ isUsed: true }))).toEqual(
        refused(EApiErrorCode.ProjectSubItemInUse),
      );
    });
  });

  describe('findTextFieldConflict (3c, mục 2.3 dòng 15)', () => {
    const forProject = {
      required: EApiErrorCode.ProjectFieldRequired,
      invalidCode: EApiErrorCode.ProjectCodeInvalid,
    };

    it('names the empty field, the code first', () => {
      expect(findTextFieldConflict({ code: '', name: '' }, forProject)).toEqual(
        refused(EApiErrorCode.ProjectFieldRequired, ['code']),
      );
      expect(findTextFieldConflict({ code: 'DA-01', name: '' }, forProject)).toEqual(
        refused(EApiErrorCode.ProjectFieldRequired, ['name']),
      );
    });

    it('refuses a code with a character outside the rule', () => {
      expect(findTextFieldConflict({ code: 'DÁ-01', name: 'Cổng' }, forProject)).toEqual(
        refused(EApiErrorCode.ProjectCodeInvalid),
      );
      expect(findTextFieldConflict({ code: 'DA 01', name: 'Cổng' }, forProject)).toEqual(
        refused(EApiErrorCode.ProjectCodeInvalid),
      );
    });

    it('lets a code of letters, digits and - _ . through', () => {
      expect(findTextFieldConflict({ code: 'DA-2027_01.a', name: 'Cổng' }, forProject)).toBeNull();
    });
  });

  describe('a closed project (hạng mục con bước 4)', () => {
    const saved = {
      code: 'DA-2027-01',
      customerPartnerId: 'c1',
      managerUserId: 'u1',
      startDate: '2027-01-04',
      endDate: null,
    };

    it('changes its name only', () => {
      expect(findProjectClosedLock(Closed, saved, { ...saved })).toBeNull();
      expect(findProjectClosedLock(Closed, saved, { ...saved, managerUserId: null })).toEqual(
        refused(EApiErrorCode.ProjectClosedNameOnly),
      );
      expect(findProjectClosedLock(Closed, saved, { ...saved, endDate: '2027-06-30' })).toEqual(
        refused(EApiErrorCode.ProjectClosedNameOnly),
      );
    });

    it('locks nothing while the project is in progress', () => {
      expect(findProjectClosedLock(InProgress, saved, { ...saved, code: 'DA-9' })).toBeNull();
    });

    it('lets its sub items change their name only', () => {
      const closed = project({ status: Closed });
      const row = { code: 'GD', costTypeId: 'e1' };
      expect(findSubItemEditConflict(closed, row, { ...row })).toBeNull();
      expect(findSubItemEditConflict(closed, row, { ...row, costTypeId: 'e2' })).toEqual(
        refused(EApiErrorCode.ProjectClosedNameOnly),
      );
    });

    it('refuses the edit of a sub item once the project lost its customer (1d)', () => {
      const row = { code: 'GD', costTypeId: 'e1' };
      expect(findSubItemEditConflict(project(), row, { ...row, costTypeId: 'e2' })).toBeNull();
      expect(findSubItemEditConflict(project({ customerPartnerId: null }), row, row)).toEqual(
        refused(EApiErrorCode.ProjectInternal, ['DA-2027-01']),
      );
    });
  });
});
