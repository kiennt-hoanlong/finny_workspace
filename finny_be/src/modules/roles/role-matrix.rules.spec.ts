import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  EHardLock,
  EPermissionAction,
  findHardLock,
} from '@finny/shared';
import { IMatrixSaveCheck, planMatrixSave, TMatrixSavePlan } from './role-matrix.rules';

const { Fin01, Fin01Hr, Fin02, Fin03, Fin04, Fin13, Fin21 } = EAuditModule;
const { View, Create, Update, Delete, Post, AmendPosted, Unpost, LockPeriod, Reopen } =
  EPermissionAction;

const code = composePermissionCode;

const compose = (overrides: Partial<IMatrixSaveCheck>): IMatrixSaveCheck => ({
  role: ECompanyRole.Accountant,
  current: [],
  changes: [],
  isRoleHeldByActor: false,
  ...overrides,
});

const refusalOf = (plan: TMatrixSavePlan): string | null => (plan.isAllowed ? null : plan.code);

describe('findHardLock (FIN-01 Bảng 3.1a, UC 4.11 4b to 4g)', () => {
  it.each([
    [ECompanyRole.CompanyAdmin, Fin02, View, EHardLock.AdministratorNoAccounting, false],
    [ECompanyRole.CompanyAdmin, Fin01, View, EHardLock.AdministratorAlwaysOn, true],
    [ECompanyRole.CompanyAdmin, Fin01, Update, EHardLock.AdministratorAlwaysOn, true],
    [ECompanyRole.CompanyAdmin, Fin01Hr, Create, EHardLock.AdministratorNoHrWrite, false],
    [ECompanyRole.Hr, Fin01, Create, EHardLock.UserAdministrationAdministratorOnly, false],
    [ECompanyRole.Ceo, Fin13, Post, EHardLock.PostingAccountantsOnly, false],
    [ECompanyRole.Ceo, Fin13, AmendPosted, EHardLock.PostingAccountantsOnly, false],
    [ECompanyRole.Manager, Fin02, LockPeriod, EHardLock.PostingAccountantsOnly, false],
    [ECompanyRole.Ceo, Fin21, View, EHardLock.DirectorAlwaysOn, true],
  ])('%s %s.%s is held by %s', (role, module, action, lock, isOn) => {
    expect(findHardLock(role, module, action)).toEqual({ lock, isOn });
  });

  it.each([
    [ECompanyRole.Accountant, Fin13, Post],
    [ECompanyRole.CompanyAdmin, Fin01, Create],
    [ECompanyRole.CompanyAdmin, Fin04, Delete],
    [ECompanyRole.Ceo, Fin02, View],
    [ECompanyRole.Accountant, Fin13, AmendPosted],
    [ECompanyRole.Accountant, Fin02, Reopen],
  ])('%s %s.%s is free', (role, module, action) => {
    expect(findHardLock(role, module, action)).toBeNull();
  });
});

describe('planMatrixSave (FIN-01 UC 4.11, steps 4 to 6)', () => {
  it('counts what goes on and off (H13)', () => {
    const plan = planMatrixSave(
      compose({
        current: [code(Fin21, View)],
        changes: [
          { module: Fin04, action: Create, isOn: true },
          { module: Fin04, action: Update, isOn: true },
          { module: Fin21, action: View, isOn: false },
        ],
      }),
    );
    expect(plan).toMatchObject({ isAllowed: true });
    if (plan.isAllowed) {
      expect(plan.switchedOn.map(({ module, action }) => code(module, action)).sort()).toEqual(
        [code(Fin04, Create), code(Fin04, Update), code(Fin04, View)].sort(),
      );
      expect(plan.switchedOff).toEqual([{ module: Fin21, action: View, isOn: false }]);
      expect(plan.toldAtOnce).toEqual([]);
    }
  });

  it('switches View on with another action of the row (QT-30 b, H14)', () => {
    const plan = planMatrixSave(
      compose({ changes: [{ module: Fin04, action: Update, isOn: true }] }),
    );
    expect(plan.isAllowed && plan.switchedOn.some((cell) => cell.action === View)).toBe(true);
  });

  it('refuses View off while another action of the row stays on (4a, R14)', () => {
    const plan = planMatrixSave(
      compose({
        current: [code(Fin03, View), code(Fin03, Create)],
        changes: [{ module: Fin03, action: View, isOn: false }],
      }),
    );
    expect(refusalOf(plan)).toBe(EApiErrorCode.ViewCellRequired);
  });

  it('refuses a hard-locked cell sent straight to the API (QT-31, R16)', () => {
    expect(
      refusalOf(
        planMatrixSave(
          compose({
            role: ECompanyRole.Ceo,
            changes: [{ module: Fin13, action: Post, isOn: true }],
          }),
        ),
      ),
    ).toBe(EApiErrorCode.CellHardLocked);
    expect(
      refusalOf(
        planMatrixSave(
          compose({
            role: ECompanyRole.CompanyAdmin,
            current: [code(Fin01, View)],
            changes: [{ module: Fin01, action: View, isOn: false }],
          }),
        ),
      ),
    ).toBe(EApiErrorCode.CellHardLocked);
  });

  it('refuses a cell that is not on the row (Bảng 4.11d)', () => {
    expect(
      refusalOf(
        planMatrixSave(compose({ changes: [{ module: Fin04, action: Post, isOn: true }] })),
      ),
    ).toBe(EApiErrorCode.CellNotInCatalogue);
  });

  it('refuses an accounting cell on for a role the caller holds (4f, R15)', () => {
    const own = { role: ECompanyRole.Manager, isRoleHeldByActor: true };
    expect(
      refusalOf(
        planMatrixSave(
          compose({ ...own, changes: [{ module: Fin02, action: Create, isOn: true }] }),
        ),
      ),
    ).toBe(EApiErrorCode.OwnRoleCellForbidden);
    expect(
      refusalOf(
        planMatrixSave(
          compose({ ...own, changes: [{ module: Fin03, action: Create, isOn: true }] }),
        ),
      ),
    ).toBe(EApiErrorCode.OwnRoleCellForbidden);
  });

  it('lets the caller change other cells of a role they hold (QT-40 e, E18)', () => {
    const own = { role: ECompanyRole.Manager, isRoleHeldByActor: true };
    expect(
      refusalOf(
        planMatrixSave(
          compose({ ...own, changes: [{ module: Fin01Hr, action: Update, isOn: true }] }),
        ),
      ),
    ).toBeNull();
    expect(
      refusalOf(
        planMatrixSave(
          compose({
            ...own,
            current: [code(Fin02, View)],
            changes: [{ module: Fin02, action: View, isOn: false }],
          }),
        ),
      ),
    ).toBeNull();
  });

  it('allows the reopen cell of FIN-02 for an accountant (E16)', () => {
    expect(
      refusalOf(
        planMatrixSave(compose({ changes: [{ module: Fin02, action: Reopen, isOn: true }] })),
      ),
    ).toBeNull();
  });

  it.each([Unpost, Reopen])('has no cell %s in FIN-13 any more (FIN-13 QT-61)', (action) => {
    expect(
      refusalOf(planMatrixSave(compose({ changes: [{ module: Fin13, action, isOn: true }] }))),
    ).toBe(EApiErrorCode.CellNotInCatalogue);
  });

  it('leaves the rows of a cell that is gone out of the View rule (QT-30 b)', () => {
    const left = [code(Fin13, Unpost), code(Fin13, Reopen)];
    const viewOff = planMatrixSave(
      compose({
        current: [code(Fin13, View), ...left],
        changes: [{ module: Fin13, action: View, isOn: false }],
      }),
    );
    expect(viewOff).toMatchObject({
      isAllowed: true,
      switchedOn: [],
      switchedOff: [{ module: Fin13, action: View, isOn: false }],
    });

    const other = planMatrixSave(
      compose({ current: left, changes: [{ module: Fin04, action: View, isOn: true }] }),
    );
    expect(other).toMatchObject({
      switchedOn: [{ module: Fin04, action: View, isOn: true }],
      switchedOff: [],
    });
  });

  it('tells at once only the cells switched on in FIN-02, 03, 13, 21 (QT-40 d, H15)', () => {
    const plan = planMatrixSave(
      compose({
        role: ECompanyRole.ReportViewer,
        current: [code(Fin13, View)],
        changes: [
          { module: Fin02, action: Delete, isOn: true },
          { module: Fin13, action: View, isOn: false },
          { module: Fin04, action: View, isOn: true },
        ],
      }),
    );
    expect(
      plan.isAllowed && plan.toldAtOnce.map((cell) => code(cell.module, cell.action)).sort(),
    ).toEqual([code(Fin02, Delete), code(Fin02, View)].sort());
  });

  it('ignores a change that keeps the cell as it is', () => {
    const plan = planMatrixSave(
      compose({
        current: [code(Fin02, View)],
        changes: [{ module: Fin02, action: View, isOn: true }],
      }),
    );
    expect(plan).toMatchObject({ isAllowed: true, switchedOn: [], switchedOff: [] });
  });

  it('refuses a hard-locked cell on for posting rights of a non-accountant', () => {
    expect(
      refusalOf(
        planMatrixSave(
          compose({
            role: ECompanyRole.Manager,
            changes: [{ module: Fin13, action: AmendPosted, isOn: true }],
          }),
        ),
      ),
    ).toBe(EApiErrorCode.CellHardLocked);
  });
});
