import { EApiErrorCode, ECompanyRole, ERoleOptionBlock } from '@finny/shared';
import { checkAssignment, IAssignmentCheck, listRoleOptions } from './role-assignment.rules';

const { Accountant, ChiefAccountant, Cashier, Ceo, CompanyAdmin, Manager, Requester, Hr } =
  ECompanyRole;
const HERE = 'company-here';
const ELSEWHERE = 'company-elsewhere';

const compose = (overrides: Partial<IAssignmentCheck>): IAssignmentCheck => ({
  actorId: 'actor',
  subjectId: 'subject',
  companyId: HERE,
  isDualRoleAllowed: false,
  dualRoleCompanyIds: [],
  held: [],
  requested: [],
  isDualRoleConfirmed: false,
  ...overrides,
});

const codeOf = (check: IAssignmentCheck): string | null => {
  const outcome = checkAssignment(check);
  return outcome.isAllowed ? null : outcome.code;
};

describe('checkAssignment (FIN-01 UC 4.9, 3a to 3h)', () => {
  it('allows a role with no conflict', () => {
    expect(codeOf(compose({ requested: [Manager] }))).toBeNull();
  });

  it('refuses a role for oneself, whatever the role (3e, R05)', () => {
    expect(codeOf(compose({ subjectId: 'actor', requested: [Manager] }))).toBe(
      EApiErrorCode.RoleSelfAssignment,
    );
  });

  it('refuses the director role (3h, R06)', () => {
    expect(codeOf(compose({ requested: [Ceo] }))).toBe(EApiErrorCode.CeoRoleNotAssignable);
  });

  it('refuses a role already held there (3a)', () => {
    expect(
      codeOf(compose({ held: [{ companyId: HERE, role: Manager }], requested: [Manager] })),
    ).toBe(EApiErrorCode.RoleAlreadyAssigned);
  });

  it('refuses an accountant role next to the director role, even with dual roles (3b, R01)', () => {
    const check = compose({
      isDualRoleAllowed: true,
      dualRoleCompanyIds: [HERE],
      held: [{ companyId: HERE, role: Ceo }],
      requested: [Accountant],
    });
    expect(codeOf(check)).toBe(EApiErrorCode.RolePairForbidden);
  });

  it('refuses cashier next to an accountant role without dual roles (3c, R02)', () => {
    const check = compose({ held: [{ companyId: HERE, role: Accountant }], requested: [Cashier] });
    const outcome = checkAssignment(check);
    expect(outcome).toMatchObject({
      isAllowed: false,
      code: EApiErrorCode.RolePairForbidden,
      mentions: [Accountant, Cashier],
    });
  });

  it('asks again for cashier next to an accountant role with dual roles (3d, E09)', () => {
    const check = compose({
      isDualRoleAllowed: true,
      dualRoleCompanyIds: [HERE],
      held: [{ companyId: HERE, role: ChiefAccountant }],
      requested: [Cashier],
    });
    expect(checkAssignment(check)).toMatchObject({
      isAllowed: false,
      code: EApiErrorCode.DualRoleConfirmationRequired,
      mentions: [ChiefAccountant],
    });
    expect(codeOf({ ...check, isDualRoleConfirmed: true })).toBeNull();
  });

  it('allows the pair at two different companies (QT-27a b, E07)', () => {
    const check = compose({
      held: [{ companyId: ELSEWHERE, role: ChiefAccountant }],
      requested: [Cashier],
    });
    expect(codeOf(check)).toBeNull();
  });

  it('allows accountant and chief accountant together (QT-27a, E08)', () => {
    const check = compose({
      held: [{ companyId: HERE, role: ChiefAccountant }],
      requested: [Accountant],
    });
    expect(codeOf(check)).toBeNull();
  });

  it('refuses the administrator role to a chief accountant of another company (QT-45.1, R03)', () => {
    const check = compose({
      held: [{ companyId: ELSEWHERE, role: ChiefAccountant }],
      requested: [CompanyAdmin],
    });
    expect(codeOf(check)).toBe(EApiErrorCode.AdministratorExtraRoleForbidden);
  });

  it('refuses human resources to an administrator (QT-45.1 b)', () => {
    const check = compose({
      held: [{ companyId: ELSEWHERE, role: CompanyAdmin }],
      requested: [Hr],
    });
    expect(codeOf(check)).toBe(EApiErrorCode.AdministratorExtraRoleForbidden);
  });

  it('refuses requester to an administrator at a company without dual roles (3g, R04)', () => {
    const check = compose({
      held: [{ companyId: HERE, role: CompanyAdmin }],
      requested: [Requester],
    });
    expect(codeOf(check)).toBe(EApiErrorCode.AdministratorExtraRoleNeedsDualRoles);
  });

  it('asks again for manager to an administrator at a company with dual roles (3g, E10)', () => {
    const check = compose({
      isDualRoleAllowed: true,
      dualRoleCompanyIds: [HERE],
      held: [{ companyId: ELSEWHERE, role: CompanyAdmin }],
      requested: [Manager],
    });
    expect(checkAssignment(check)).toMatchObject({
      code: EApiErrorCode.DualRoleConfirmationRequired,
      mentions: [CompanyAdmin, Manager],
    });
    expect(codeOf({ ...check, isDualRoleConfirmed: true })).toBeNull();
  });

  it('checks the manager held elsewhere when the administrator role is given (QT-45.1 a)', () => {
    const check = compose({
      dualRoleCompanyIds: [HERE],
      isDualRoleAllowed: true,
      held: [{ companyId: ELSEWHERE, role: Manager }],
      requested: [CompanyAdmin],
    });
    expect(codeOf(check)).toBe(EApiErrorCode.AdministratorExtraRoleNeedsDualRoles);
  });

  it('refuses the whole save when one of the roles fails (QT-46.1 d, R08)', () => {
    const check = compose({
      held: [{ companyId: HERE, role: Accountant }],
      requested: [Manager, Cashier],
    });
    expect(codeOf(check)).toBe(EApiErrorCode.RolePairForbidden);
  });

  it('names every extra role a new administrator holds (3g)', () => {
    const check = compose({
      isDualRoleAllowed: true,
      dualRoleCompanyIds: [HERE, ELSEWHERE],
      held: [
        { companyId: HERE, role: Manager },
        { companyId: ELSEWHERE, role: Manager },
        { companyId: HERE, role: Requester },
      ],
      requested: [CompanyAdmin],
    });
    expect(checkAssignment(check)).toMatchObject({ mentions: [CompanyAdmin, Manager, Requester] });
  });

  it('checks the requested roles against each other', () => {
    expect(codeOf(compose({ requested: [Accountant, Cashier] }))).toBe(
      EApiErrorCode.RolePairForbidden,
    );
  });
});

describe('listRoleOptions (the greyed roles of the dialog)', () => {
  const optionsOf = (
    held: ECompanyRole[],
    { hasWorkingRecord = true, isDualRoleAllowed = false, companyId = HERE } = {},
  ) => {
    const options = listRoleOptions({
      companyId: HERE,
      isDualRoleAllowed,
      dualRoleCompanyIds: isDualRoleAllowed ? [HERE] : [],
      held: held.map((role) => ({ companyId, role })),
      hasWorkingRecord,
    });
    return (role: ECompanyRole) => options.find((option) => option.role === role);
  };

  it('greys what is held, the director role and the pairs always barred (3a, 3b, 3h, H02)', () => {
    const optionOf = optionsOf([Accountant, Manager]);
    expect(optionOf(Accountant)?.block).toBe(ERoleOptionBlock.Assigned);
    expect(optionOf(Ceo)?.block).toBe(ERoleOptionBlock.Ceo);
    expect(optionOf(CompanyAdmin)?.block).toBe(ERoleOptionBlock.ForbiddenPair);
    expect(optionOf(Hr)).toEqual({ role: Hr, block: null, conflict: null });
  });

  it('says what choosing cashier meets next to an accounting role (3c, 3d, TASK-1500, TASK-1502)', () => {
    expect(optionsOf([Accountant])(Cashier)).toEqual({
      role: Cashier,
      block: null,
      conflict: { code: EApiErrorCode.RolePairForbidden, roles: [Accountant, Cashier] },
    });
    expect(optionsOf([ChiefAccountant], { isDualRoleAllowed: true })(Cashier)?.conflict).toEqual({
      code: EApiErrorCode.DualRoleConfirmationRequired,
      roles: [ChiefAccountant],
    });
  });

  it.each([Manager, Requester])(
    'says what choosing %s meets for an administrator, of another company too (3g, TASK-1504, TASK-1505)',
    (role) => {
      const elsewhere = { companyId: ELSEWHERE };
      expect(optionsOf([CompanyAdmin], elsewhere)(role)).toEqual({
        role,
        block: null,
        conflict: { code: EApiErrorCode.AdministratorExtraRoleNeedsDualRoles, roles: [] },
      });
      expect(
        optionsOf([CompanyAdmin], { ...elsewhere, isDualRoleAllowed: true })(role)?.conflict,
      ).toEqual({ code: EApiErrorCode.DualRoleConfirmationRequired, roles: [CompanyAdmin, role] });
    },
  );

  it('greys the four roles that need a working employee record without one (3j, TASK-1506)', () => {
    const optionOf = optionsOf([], { hasWorkingRecord: false });
    [Accountant, ChiefAccountant, Cashier, Hr].forEach((role) => {
      expect(optionOf(role)?.block).toBe(ERoleOptionBlock.EmployeeNotLinked);
    });
    [Manager, Requester, CompanyAdmin, ECompanyRole.ReportViewer].forEach((role) => {
      expect(optionOf(role)?.block).toBeNull();
    });
  });

  it('keeps "held" as the reason of a role held without a record (3a before 3j)', () => {
    expect(optionsOf([Accountant], { hasWorkingRecord: false })(Accountant)?.block).toBe(
      ERoleOptionBlock.Assigned,
    );
  });
});
