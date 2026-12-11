import { ECompanyRole } from '@finny/shared';
import { decidePersonOutcome, IPersonFacts } from './resignation-job.rules';

const HL = 'hl';
const MDR = 'mdr';

const facts = (overrides: Partial<IPersonFacts> = {}): IPersonFacts => ({
  userId: 'u-1',
  hasWorkingRecord: false,
  isLocked: false,
  resignedCompanyIds: [MDR],
  roles: [{ companyId: MDR, role: ECompanyRole.Requester }],
  otherActiveHolders: () => 1,
  chiefAccountantOf: () => null,
  activeCompanyIds: [HL, MDR],
  ...overrides,
});

describe('decidePersonOutcome (QT-43.2 to QT-43.2c, QT-43.6)', () => {
  it('locks someone with no working record left and keeps every role (QT-43.2, QT-10 d)', () => {
    expect(decidePersonOutcome(facts())).toEqual({
      lock: true,
      rolesToRemove: [],
      rolesKept: [],
      lostAdministratorAt: [],
      lostCeoAt: [],
    });
  });

  it('does not lock twice an account already locked (QT-43.2 c)', () => {
    expect(decidePersonOutcome(facts({ isLocked: true })).lock).toBe(false);
  });

  it('locks the last administrator anyway, and names the companies left without one (H40)', () => {
    const outcome = decidePersonOutcome(
      facts({
        roles: [
          { companyId: HL, role: ECompanyRole.CompanyAdmin },
          { companyId: MDR, role: ECompanyRole.CompanyAdmin },
        ],
        otherActiveHolders: () => 0,
      }),
    );

    expect(outcome).toMatchObject({ lock: true, lostAdministratorAt: [HL, MDR], lostCeoAt: [] });
  });

  it('names a company left without its director (H41)', () => {
    expect(
      decidePersonOutcome(
        facts({ roles: [{ companyId: MDR, role: ECompanyRole.Ceo }], otherActiveHolders: () => 0 }),
      ).lostCeoAt,
    ).toEqual([MDR]);
  });

  it('does not count an inactive company as lost (QT-11 c)', () => {
    expect(
      decidePersonOutcome(
        facts({
          roles: [{ companyId: MDR, role: ECompanyRole.CompanyAdmin }],
          otherActiveHolders: () => 0,
          activeCompanyIds: [HL],
        }),
      ).lostAdministratorAt,
    ).toEqual([]);
  });

  it('keeps the account of someone still working elsewhere and removes the roles of that company only (H36, QT-43.2a)', () => {
    const outcome = decidePersonOutcome(
      facts({
        hasWorkingRecord: true,
        resignedCompanyIds: [HL],
        roles: [
          { companyId: HL, role: ECompanyRole.Accountant },
          { companyId: HL, role: ECompanyRole.ChiefAccountant },
          { companyId: MDR, role: ECompanyRole.Accountant },
        ],
        chiefAccountantOf: (companyId) => (companyId === HL ? 'u-1' : null),
      }),
    );

    expect(outcome).toEqual({
      lock: false,
      rolesToRemove: [{ companyId: HL, role: ECompanyRole.Accountant }],
      rolesKept: [{ companyId: HL, role: ECompanyRole.ChiefAccountant }],
      lostAdministratorAt: [],
      lostCeoAt: [],
    });
  });

  it('keeps the role of the last active administrator or director of the company (QT-11 d)', () => {
    const outcome = decidePersonOutcome(
      facts({
        hasWorkingRecord: true,
        resignedCompanyIds: [MDR],
        roles: [
          { companyId: MDR, role: ECompanyRole.CompanyAdmin },
          { companyId: MDR, role: ECompanyRole.Ceo },
        ],
        otherActiveHolders: (_companyId, role) => (role === ECompanyRole.Ceo ? 1 : 0),
      }),
    );

    expect(outcome.rolesToRemove).toEqual([{ companyId: MDR, role: ECompanyRole.Ceo }]);
    expect(outcome.rolesKept).toEqual([{ companyId: MDR, role: ECompanyRole.CompanyAdmin }]);
  });
});
