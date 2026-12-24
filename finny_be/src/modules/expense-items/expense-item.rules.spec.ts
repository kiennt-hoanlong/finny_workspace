import {
  ECostElement,
  EDocumentRequiredAt,
  EExpenseItemMissing,
  EExpenseItemStatus,
  EExpenseNature,
  EApiErrorCode,
} from '@finny/shared';
import {
  composeSaveData,
  findActivateConflict,
  findDeactivateConflict,
  findDeleteConflict,
  findMissing,
  findReactivateConflict,
  findSaveConflict,
  findUpdateConflict,
  IExpenseItemFacts,
  IExpenseSaveFacts,
} from './expense-item.rules';

const { Active, Inactive, NotActivated } = EExpenseItemStatus;
const { LegalBasis, DeductionCondition, NonDeductibleReason, RequiredDocument } =
  EExpenseItemMissing;

const group = (overrides: Partial<IExpenseItemFacts> = {}): IExpenseItemFacts => ({
  code: 'VP',
  name: 'Văn phòng',
  level: 1,
  status: Active,
  isSystem: false,
  isUsed: false,
  isDeductible: true,
  legalBasis: null,
  deductionCondition: null,
  documents: [],
  parent: null,
  ...overrides,
});

const item = (overrides: Partial<IExpenseItemFacts> = {}): IExpenseItemFacts => ({
  code: 'VP-THUE',
  name: 'Thuê văn phòng',
  level: 2,
  status: NotActivated,
  isSystem: false,
  isUsed: false,
  isDeductible: true,
  legalBasis: 'Luật Thuế thu nhập doanh nghiệp',
  deductionCondition: 'Có hợp đồng thuê, hóa đơn',
  documents: [{ isRequired: true }],
  parent: { code: 'VP', level: 1, status: Active },
  ...overrides,
});

const save = (overrides: Partial<IExpenseSaveFacts> = {}): IExpenseSaveFacts => ({
  nature: EExpenseNature.Admin,
  costElement: null,
  account: { code: '6427', isShared: true, isActive: true, isKept: false },
  parent: { code: 'VP', level: 1, status: Active },
  documentNames: ['Hợp đồng thuê', 'Hóa đơn'],
  isParentKept: false,
  current: null,
  ...overrides,
});

describe('findSaveConflict (4.8 bước 5)', () => {
  it('H03 accepts an administrative item suggesting 6427', () => {
    expect(findSaveConflict(save())).toBeNull();
  });

  it('H02 accepts a group with no parent and no account', () => {
    expect(findSaveConflict(save({ parent: null, account: null }))).toBeNull();
  });

  it('R14 5c refuses an item of level 2 as the parent', () => {
    expect(
      findSaveConflict(save({ parent: { code: 'VP-THUE', level: 2, status: Active } })),
    ).toEqual({ code: EApiErrorCode.ExpenseItemParentNotGroup, mentions: [] });
  });

  it('R15 QT-93 g refuses an inactive group as the parent', () => {
    expect(findSaveConflict(save({ parent: { code: 'VP', level: 1, status: Inactive } }))).toEqual({
      code: EApiErrorCode.ExpenseItemParentInactive,
      mentions: ['VP'],
    });
  });

  it('accepts a group not yet activated as the parent', () => {
    expect(
      findSaveConflict(save({ parent: { code: 'KD', level: 1, status: NotActivated } })),
    ).toBeNull();
  });

  it('R16 5d refuses a direct service item with no cost element', () => {
    expect(
      findSaveConflict(save({ nature: EExpenseNature.DirectService, account: null }))?.code,
    ).toBe(EApiErrorCode.ExpenseItemCostElementRequired);
  });

  it('H04 accepts a direct service item with its cost element', () => {
    expect(
      findSaveConflict(
        save({
          nature: EExpenseNature.DirectService,
          costElement: ECostElement.DirectLabor,
          account: { code: '622', isShared: true, isActive: true, isKept: false },
        }),
      ),
    ).toBeNull();
  });

  it.each([
    [EExpenseNature.Admin, '154'],
    [EExpenseNature.Selling, '632'],
    [EExpenseNature.Admin, '1541'],
  ])('R17, R18 5e refuses a %s item suggesting %s', (nature, code) => {
    expect(
      findSaveConflict(
        save({ nature, account: { code, isShared: true, isActive: true, isKept: false } }),
      )?.code,
    ).toBe(EApiErrorCode.ExpenseItemAccountNotForNature);
  });

  it('accepts a direct service item suggesting 154', () => {
    expect(
      findSaveConflict(
        save({
          nature: EExpenseNature.DirectService,
          costElement: ECostElement.Overhead,
          account: { code: '154', isShared: true, isActive: true, isKept: false },
        }),
      ),
    ).toBeNull();
  });

  it.each(['811', '8111'])('H05, E04 accepts an other item suggesting %s', (code) => {
    expect(
      findSaveConflict(
        save({
          nature: EExpenseNature.Other,
          account: { code, isShared: true, isActive: true, isKept: false },
        }),
      ),
    ).toBeNull();
  });

  it('R19 5g refuses an other item suggesting an account outside 811', () => {
    expect(
      findSaveConflict(
        save({
          nature: EExpenseNature.Other,
          account: { code: '6427', isShared: true, isActive: true, isKept: false },
        }),
      )?.code,
    ).toBe(EApiErrorCode.ExpenseItemOtherNeeds811);
  });

  it('R20 QT-04 refuses an account of one company', () => {
    expect(
      findSaveConflict(
        save({ account: { code: '6427', isShared: false, isActive: true, isKept: false } }),
      )?.code,
    ).toBe(EApiErrorCode.ExpenseItemAccountNotShared);
  });

  it('E05 accepts an item with no suggested account', () => {
    expect(findSaveConflict(save({ account: null }))).toBeNull();
  });

  it('R22 5f refuses two documents of the same name, ignoring case and spaces', () => {
    expect(findSaveConflict(save({ documentNames: ['Hóa đơn', ' hóa  đơn '] }))?.code).toBe(
      EApiErrorCode.ExpenseItemDocumentNameTaken,
    );
  });
});

describe('findMissing (4.9 bước 2, QT-41 b, d)', () => {
  it('H09 a group needs nothing more', () => {
    expect(findMissing(group())).toEqual([]);
  });

  it('H10 an item with all three needs nothing', () => {
    expect(findMissing(item())).toEqual([]);
  });

  it('R23 names the missing legal basis', () => {
    expect(findMissing(item({ legalBasis: '  ' }))).toEqual([LegalBasis]);
  });

  it('R24 names the missing deduction condition', () => {
    expect(findMissing(item({ deductionCondition: null }))).toEqual([DeductionCondition]);
  });

  it('R25 counts only required documents', () => {
    expect(findMissing(item({ documents: [{ isRequired: false }] }))).toEqual([RequiredDocument]);
  });

  it('R26 names every missing part, in order', () => {
    expect(findMissing(item({ legalBasis: null, documents: [] }))).toEqual([
      LegalBasis,
      RequiredDocument,
    ]);
  });

  it('H11 a non deductible item needs no document', () => {
    expect(findMissing(item({ isDeductible: false, documents: [] }))).toEqual([]);
  });

  it('R27, R61 a non deductible item still needs its reason, by its own name', () => {
    expect(findMissing(item({ isDeductible: false, deductionCondition: '' }))).toEqual([
      NonDeductibleReason,
    ]);
  });

  it('R62 a non deductible item lacking both names the basis, then the reason, never a document', () => {
    expect(
      findMissing(
        item({ isDeductible: false, legalBasis: null, deductionCondition: null, documents: [] }),
      ),
    ).toEqual([LegalBasis, NonDeductibleReason]);
  });
});

describe('findActivateConflict (4.9 luồng chính)', () => {
  it('H10 activates a complete item under an active group', () => {
    expect(findActivateConflict(item())).toBeNull();
  });

  it('R23 2a refuses an incomplete item, naming what it lacks', () => {
    expect(findActivateConflict(item({ legalBasis: null }))).toEqual({
      code: EApiErrorCode.ExpenseItemActivationIncomplete,
      mentions: ['VP-THUE', LegalBasis],
    });
  });

  it('R28 2b refuses an item whose group is not active', () => {
    expect(
      findActivateConflict(item({ parent: { code: 'KD', level: 1, status: NotActivated } })),
    ).toEqual({
      code: EApiErrorCode.ExpenseItemParentNotActive,
      mentions: ['KD'],
    });
  });

  it.each([Active, Inactive])('R32, R33 refuses an item already %s', (status) => {
    expect(findActivateConflict(item({ status }))).toEqual({
      code: EApiErrorCode.ExpenseItemStatusChanged,
      mentions: ['VP-THUE', status],
    });
  });
});

describe('findDeactivateConflict (4.9 luồng ngừng dùng)', () => {
  it('H12 stops an active item', () => {
    expect(findDeactivateConflict(item({ status: Active }), 0)).toBeNull();
  });

  it('R38 1a refuses a group with active items', () => {
    expect(findDeactivateConflict(group(), 2)).toEqual({
      code: EApiErrorCode.ExpenseItemGroupHasActiveItems,
      mentions: ['VP', '2'],
    });
  });

  it('E10 stops a group whose items are all stopped or not activated', () => {
    expect(findDeactivateConflict(group(), 0)).toBeNull();
  });

  it('R45 1c refuses CP-DUAN', () => {
    expect(
      findDeactivateConflict(item({ code: 'CP-DUAN', status: Active, isSystem: true }), 0)?.code,
    ).toBe(EApiErrorCode.ExpenseItemProjectCostCannotDeactivate);
  });

  it.each([NotActivated, Inactive])('R34, R35 refuses an item %s', (status) => {
    expect(findDeactivateConflict(item({ status }), 0)?.code).toBe(
      EApiErrorCode.ExpenseItemStatusChanged,
    );
  });
});

describe('findReactivateConflict (4.9 Dùng lại)', () => {
  it('H13 uses again a complete item under an active group', () => {
    expect(findReactivateConflict(item({ status: Inactive }))).toBeNull();
  });

  it('R39 3a refuses an incomplete item', () => {
    expect(findReactivateConflict(item({ status: Inactive, documents: [] }))).toEqual({
      code: EApiErrorCode.ExpenseItemReactivationIncomplete,
      mentions: ['VP-THUE', RequiredDocument],
    });
  });

  it('R40 3b refuses an item whose group is stopped', () => {
    expect(
      findReactivateConflict(
        item({ status: Inactive, parent: { code: 'VP', level: 1, status: Inactive } }),
      ),
    ).toEqual({ code: EApiErrorCode.ExpenseItemParentStopped, mentions: ['VP'] });
  });

  it('uses again a stopped group', () => {
    expect(findReactivateConflict(group({ status: Inactive }))).toBeNull();
  });

  it.each([Active, NotActivated])('R36, R37 refuses an item %s', (status) => {
    expect(findReactivateConflict(item({ status }))?.code).toBe(
      EApiErrorCode.ExpenseItemStatusChanged,
    );
  });
});

describe('findUpdateConflict (4.8 luồng sửa)', () => {
  const sent = { code: 'VP-THUE', parentCode: 'VP' as string | null };

  it('H07 accepts a change of an item not yet activated', () => {
    expect(findUpdateConflict(item(), sent, item({ legalBasis: null }))).toBeNull();
  });

  it('R45, R48 2c refuses any change of CP-DUAN', () => {
    const projectCost = item({ code: 'CP-DUAN', isSystem: true, status: Active });
    expect(
      findUpdateConflict(projectCost, { code: 'CP-DUAN', parentCode: 'NS' }, projectCost)?.code,
    ).toBe(EApiErrorCode.ExpenseItemProjectCostLocked);
  });

  it('R46 refuses a new code for an item Finny loads', () => {
    const payroll = item({ code: 'LUONG', isSystem: true, status: Active });
    expect(findUpdateConflict(payroll, { code: 'LUONG2', parentCode: 'VP' }, payroll)?.code).toBe(
      EApiErrorCode.ExpenseItemSystemLocked,
    );
  });

  it('R46 2c refuses a new code for a group Finny loads, naming the group', () => {
    const staff = group({ code: 'NS', name: 'Chi phí nhân sự', isSystem: true });
    expect(findUpdateConflict(staff, { code: 'NS2', parentCode: null }, staff)).toEqual({
      code: EApiErrorCode.ExpenseItemSystemGroupLocked,
      mentions: ['Chi phí nhân sự'],
    });
  });

  it('H17 accepts a new name for an item Finny loads', () => {
    const payroll = item({ code: 'LUONG', isSystem: true, status: Active });
    expect(findUpdateConflict(payroll, { code: 'LUONG', parentCode: 'VP' }, payroll)).toBeNull();
  });

  it('R47 refuses a new code for a used item', () => {
    const used = item({ isUsed: true, status: Active });
    expect(findUpdateConflict(used, { code: 'VP-THUE2', parentCode: 'VP' }, used)?.code).toBe(
      EApiErrorCode.ExpenseItemCodeLocked,
    );
  });

  it.each([
    ['R29', { legalBasis: null }],
    ['R30', { deductionCondition: ' ' }],
    ['R31', { documents: [{ isRequired: false }] }],
  ])('%s 1a refuses an active item left incomplete', (_case, after) => {
    const current = item({ status: Active });
    expect(findUpdateConflict(current, sent, item({ status: Active, ...after }))?.code).toBe(
      EApiErrorCode.ExpenseItemActiveIncomplete,
    );
  });

  it.each([
    ['R20', { legalBasis: ' ' }],
    ['R21', { deductionCondition: null }],
  ])('%s 1a has a refusal of its own for an item that is not deductible', (_case, after) => {
    const current = item({ status: Active, isDeductible: false, documents: [] });
    expect(findUpdateConflict(current, sent, { ...current, ...after })).toEqual({
      code: EApiErrorCode.ExpenseItemActiveNotDeductibleIncomplete,
      mentions: [],
    });
  });

  it('H24 asks no document of an active item that is not deductible, E60 nothing of LUONG', () => {
    const current = item({ status: Active, isDeductible: false, documents: [] });
    expect(findUpdateConflict(current, sent, { ...current, name: 'Tên mới' })).toBeNull();
    const payroll = item({ code: 'LUONG', isSystem: true, status: Active, legalBasis: null });
    expect(
      findUpdateConflict(payroll, { code: 'LUONG', parentCode: 'VP' }, { ...payroll, name: 'X' }),
    ).toBeNull();
  });

  it('1a asks what the item is after the edit: no longer deductible, or again', () => {
    const current = item({ status: Active, documents: [{ isRequired: true }] });
    const stripped = item({ status: Active, documents: [] });
    expect(findUpdateConflict(current, sent, { ...stripped, isDeductible: false })).toBeNull();
    expect(findUpdateConflict({ ...stripped, isDeductible: false }, sent, stripped)?.code).toBe(
      EApiErrorCode.ExpenseItemActiveIncomplete,
    );
  });

  it('E07 accepts an active item that keeps one required document', () => {
    const current = item({
      status: Active,
      documents: [{ isRequired: true }, { isRequired: true }],
    });
    expect(findUpdateConflict(current, sent, item({ status: Active }))).toBeNull();
  });

  it('E09 accepts any change of an active group', () => {
    expect(findUpdateConflict(group(), { code: 'VP', parentCode: null }, group())).toBeNull();
  });
});

describe('findDeleteConflict (4.8 Xóa)', () => {
  it('H14 deletes an unused item', () => {
    expect(findDeleteConflict(item(), 0)).toBeNull();
  });

  it('R41 2a refuses a used item', () => {
    expect(findDeleteConflict(item({ isUsed: true }), 0)?.code).toBe(
      EApiErrorCode.ExpenseItemInUse,
    );
  });

  it('R43 2b refuses a group with items', () => {
    expect(findDeleteConflict(group(), 3)).toEqual({
      code: EApiErrorCode.ExpenseItemGroupHasItems,
      mentions: ['VP', '3'],
    });
  });

  it('R45 2c refuses CP-DUAN', () => {
    expect(findDeleteConflict(item({ code: 'CP-DUAN', isSystem: true }), 0)?.code).toBe(
      EApiErrorCode.ExpenseItemProjectCostLocked,
    );
  });

  it('R44 2c refuses a group Finny loads before counting its items', () => {
    const staff = group({ code: 'NS', name: 'Chi phí nhân sự', isSystem: true });
    expect(findDeleteConflict(staff, 3)).toEqual({
      code: EApiErrorCode.ExpenseItemSystemGroupLocked,
      mentions: ['Chi phí nhân sự'],
    });
  });

  it('R44 refuses LUONG with the common sentence (QT-93 h)', () => {
    expect(findDeleteConflict(item({ code: 'LUONG', isSystem: true }), 0)?.code).toBe(
      EApiErrorCode.ExpenseItemSystemLocked,
    );
  });
});

describe('composeSaveData', () => {
  it('drops the cost element of an item that is not direct service', () => {
    expect(
      composeSaveData(
        {
          nature: EExpenseNature.Admin,
          costElement: ECostElement.DirectLabor,
          legalBasis: '  ',
          deductionCondition: ' Có hóa đơn ',
          documents: [],
        },
        null,
      ),
    ).toMatchObject({ costElement: null, legalBasis: null, deductionCondition: 'Có hóa đơn' });
  });

  it('E06 keeps "Cần có lúc" only on a required document, Lúc nộp phiếu by default', () => {
    expect(
      composeSaveData(
        {
          nature: EExpenseNature.Admin,
          costElement: null,
          legalBasis: null,
          deductionCondition: null,
          documents: [
            { name: ' Hợp đồng ', isRequired: true, sortOrder: 1, requiredAt: null },
            {
              name: 'Biên bản',
              isRequired: false,
              sortOrder: 2,
              requiredAt: EDocumentRequiredAt.OnPosting,
            },
          ],
        },
        null,
      ).documents,
    ).toEqual([
      {
        name: 'Hợp đồng',
        isRequired: true,
        sortOrder: 1,
        requiredAt: EDocumentRequiredAt.OnSubmit,
      },
      { name: 'Biên bản', isRequired: false, sortOrder: 2, requiredAt: null },
    ]);
  });
});

describe('round 1 of the review', () => {
  const payroll = item({
    code: 'LUONG',
    isSystem: true,
    status: Active,
    legalBasis: null,
    deductionCondition: null,
    documents: [],
    parent: { code: 'NS', level: 1, status: Active },
  });

  it('C1 renames LUONG as Finny loads it, with nothing of the three (QT-41 d, issue #41)', () => {
    expect(findUpdateConflict(payroll, { code: 'LUONG', parentCode: 'NS' }, payroll)).toBeNull();
  });

  it('C1 an item Finny loads lacks nothing to be in use', () => {
    expect(findMissing(payroll)).toEqual([]);
  });

  it('R59 5d refuses a direct service group with no cost element (Bảng 4.8a dòng 6)', () => {
    expect(
      findSaveConflict(save({ nature: EExpenseNature.DirectService, parent: null, account: null }))
        ?.code,
    ).toBe(EApiErrorCode.ExpenseItemCostElementRequired);
  });

  it('H17 the group CP needs no cost element (QT-39 b)', () => {
    expect(
      findSaveConflict(
        save({
          nature: EExpenseNature.DirectService,
          parent: null,
          account: null,
          current: { code: 'CP', isSystem: true },
        }),
      ),
    ).toBeNull();
  });

  it('C3 refuses a stopped account newly chosen (QT-02 b)', () => {
    expect(
      findSaveConflict(
        save({ account: { code: '6427', isShared: true, isActive: false, isKept: false } }),
      ),
    ).toEqual({ code: EApiErrorCode.ExpenseItemAccountInactive, mentions: ['6427'] });
  });

  it('C3 keeps a stopped account the item already had', () => {
    expect(
      findSaveConflict(
        save({ account: { code: '6427', isShared: true, isActive: false, isKept: true } }),
      ),
    ).toBeNull();
  });

  it('M1 an active item does not move under a group not in use (QT-41 h)', () => {
    const current = item({ status: Active });
    expect(
      findUpdateConflict(
        current,
        { code: 'VP-THUE', parentCode: 'KD' },
        item({ status: Active, parent: { code: 'KD', level: 1, status: NotActivated } }),
      ),
    ).toEqual({ code: EApiErrorCode.ExpenseItemParentNotActive, mentions: ['KD'] });
  });

  it('M2 an item under a stopped group is still edited while it stays there', () => {
    expect(
      findSaveConflict(
        save({ parent: { code: 'VP', level: 1, status: Inactive }, isParentKept: true }),
      ),
    ).toBeNull();
  });
});

describe('composeSaveData, the cost element of a group (QT-39 b)', () => {
  const direct = {
    nature: EExpenseNature.DirectService,
    costElement: ECostElement.Overhead,
    legalBasis: null,
    deductionCondition: null,
    documents: [],
  };

  it('keeps it on a direct service group', () => {
    expect(composeSaveData(direct, null).costElement).toBe(ECostElement.Overhead);
  });

  it('drops it from the group CP', () => {
    expect(composeSaveData(direct, { code: 'CP', isSystem: true }).costElement).toBeNull();
  });
});
