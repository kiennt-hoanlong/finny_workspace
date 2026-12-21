import { ELedgerPartyKind, IBalanceFigures, ILedgerParty } from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  composePartyBalances,
  composeTrialBalance,
  ITrialBalanceAccount,
} from './ledger-balance-tables.rules';
import {
  composeBalanceUnits,
  IBalanceSum,
  IBalanceSums,
  IPartyBalanceSum,
} from './ledger-balance-units.rules';

const { Partner, Employee } = ELedgerPartyKind;
const decimal = (value: number) => new Prisma.Decimal(value);

const sumOf = (
  accountId: string,
  debit: number,
  credit: number,
  [currencyCode, foreignDebit, foreignCredit]: [string, number, number] = ['VND', 0, 0],
): IBalanceSum => ({
  accountId,
  currencyCode,
  debit: decimal(debit),
  credit: decimal(credit),
  foreignDebit: decimal(foreignDebit),
  foreignCredit: decimal(foreignCredit),
});
const ofPartner = (sum: IBalanceSum, partnerId: string): IPartyBalanceSum => ({
  ...sum,
  partnerId,
  employeeId: null,
});
const ofEmployee = (sum: IBalanceSum, employeeId: string): IPartyBalanceSum => ({
  ...sum,
  partnerId: null,
  employeeId,
});
const NONE: IBalanceSums = { accounts: [], parties: [] };

const accountOf = (id: string, over: Partial<ITrialBalanceAccount> = {}): ITrialBalanceAccount => ({
  id,
  code: id,
  name: `Tài khoản ${id}`,
  parentId: null,
  isActive: true,
  tracksPartner: false,
  requiresEmployee: false,
  ...over,
});

const figures = (
  opening: [number, number],
  period: [number, number],
  closing: [number, number],
): IBalanceFigures => ({
  openingDebit: opening[0],
  openingCredit: opening[1],
  periodDebit: period[0],
  periodCredit: period[1],
  closingDebit: closing[0],
  closingCredit: closing[1],
});

const unitsOf = (
  opening: IBalanceSums,
  period: IBalanceSums,
  {
    currencyCode = null,
    kept = {},
  }: { currencyCode?: string | null; kept?: Record<string, string> } = {},
) =>
  composeBalanceUnits({ opening, period }, { currencyCode, keptPartnerOf: (id) => kept[id] ?? id });

const DONG_ONLY = { showsForeign: false, includeZero: false };

describe('composeTrialBalance', () => {
  it('QT-73: shows both sides of an account whose partners stand on both', () => {
    // A customer owes 220, another has paid 30 ahead; the second is then invoiced 50.
    const units = unitsOf(
      {
        accounts: [sumOf('131', 220, 30)],
        parties: [ofPartner(sumOf('131', 220, 0), 'p1'), ofPartner(sumOf('131', 0, 30), 'p2')],
      },
      { accounts: [sumOf('131', 50, 0)], parties: [ofPartner(sumOf('131', 50, 0), 'p2')] },
    );

    const { rows, total } = composeTrialBalance(
      [accountOf('131', { tracksPartner: true })],
      units,
      DONG_ONLY,
    );

    expect(rows).toEqual([
      {
        account: { id: '131', code: '131', name: 'Tài khoản 131' },
        parentId: null,
        level: 1,
        tracksParty: true,
        ...figures([220, 30], [50, 0], [240, 0]),
        foreign: null,
      },
    ]);
    expect(total).toEqual({ ...figures([220, 30], [50, 0], [240, 0]), foreign: null });
  });

  it('counts a merged partner with the one kept before it chooses a side (QT-37)', () => {
    const opening = {
      accounts: [sumOf('331', 40, 100)],
      parties: [ofPartner(sumOf('331', 0, 100), 'kept'), ofPartner(sumOf('331', 40, 0), 'merged')],
    };
    const accounts = [accountOf('331', { tracksPartner: true })];

    const apart = composeTrialBalance(accounts, unitsOf(opening, NONE), DONG_ONLY);
    const together = composeTrialBalance(
      accounts,
      unitsOf(opening, NONE, { kept: { merged: 'kept' } }),
      DONG_ONLY,
    );

    expect(apart.total).toMatchObject({ closingDebit: 40, closingCredit: 100 });
    expect(together.total).toMatchObject({ closingDebit: 0, closingCredit: 60 });
  });

  it('keeps on its own side what was posted without a party', () => {
    const units = unitsOf(
      {
        accounts: [sumOf('331', 25, 100)],
        parties: [ofPartner(sumOf('331', 0, 100), 'p1')],
      },
      NONE,
    );

    expect(
      composeTrialBalance([accountOf('331', { tracksPartner: true })], units, DONG_ONLY).total,
    ).toMatchObject({ openingDebit: 25, openingCredit: 100 });
  });

  it('adds up the children of a parent side by side, and what 4111 holds itself (QT-34)', () => {
    const accounts = [
      accountOf('411'),
      accountOf('4111', { parentId: '411' }),
      accountOf('41111', { parentId: '4111' }),
      accountOf('4112', { parentId: '411' }),
    ];
    const units = unitsOf(
      {
        accounts: [sumOf('4111', 0, 100), sumOf('41111', 0, 20), sumOf('4112', 5, 0)],
        parties: [],
      },
      { accounts: [sumOf('41111', 0, 3)], parties: [] },
    );

    const { rows, total } = composeTrialBalance(accounts, units, DONG_ONLY);

    expect(rows.map(({ account, parentId, level }) => [account.code, parentId, level])).toEqual([
      ['411', null, 1],
      ['4111', '411', 2],
      ['41111', '4111', 3],
      ['4112', '411', 2],
    ]);
    expect(rows[1]).toMatchObject(figures([0, 120], [0, 3], [0, 123]));
    expect(rows[0]).toMatchObject(figures([5, 120], [0, 3], [5, 123]));
    // The roots only: a child already counts in its parent.
    expect(total).toMatchObject(figures([5, 120], [0, 3], [5, 123]));
  });

  describe('accounts without a figure', () => {
    const accounts = [
      accountOf('111'),
      accountOf('138', { isActive: false }),
      accountOf('1388', { parentId: '138' }),
      accountOf('999', { isActive: false }),
    ];
    // Posted, then cancelled: the row of the balance stays, at 0.
    const units = unitsOf({ accounts: [sumOf('111', 0, 0)], parties: [] }, NONE);

    it('are left out', () => {
      expect(composeTrialBalance(accounts, units, DONG_ONLY).rows).toEqual([]);
    });

    it('are there when asked for: those in use, under all their parents', () => {
      const { rows } = composeTrialBalance(accounts, units, { ...DONG_ONLY, includeZero: true });

      expect(rows.map(({ account }) => account.code)).toEqual(['111', '138', '1388']);
    });
  });

  it('adds the figures of a currency next to those in dong, which stay of all currencies', () => {
    const units = unitsOf(
      { accounts: [sumOf('1122', 50_800_000, 0, ['USD', 2_000, 0])], parties: [] },
      {
        accounts: [
          sumOf('1122', 0, 12_700_000, ['USD', 0, 500.5]),
          sumOf('1122', 1_000, 0, ['EUR', 1, 0]),
        ],
        parties: [],
      },
      { currencyCode: 'USD' },
    );

    const { rows } = composeTrialBalance([accountOf('1122')], units, {
      showsForeign: true,
      includeZero: false,
    });

    expect(rows[0]).toMatchObject({
      ...figures([50_800_000, 0], [1_000, 12_700_000], [38_101_000, 0]),
      foreign: {
        openingDebit: '2000.00',
        openingCredit: '0.00',
        periodDebit: '0.00',
        periodCredit: '500.50',
        closingDebit: '1499.50',
        closingCredit: '0.00',
      },
    });
  });
});

describe('composePartyBalances', () => {
  const party = (kind: ELedgerPartyKind, id: string, code: string): ILedgerParty => ({
    kind,
    id,
    code,
    name: `Tên ${code}`,
  });
  const options = { ...DONG_ONLY, hidesEmployees: false };

  it('has one row for each partner by code, then what has no partner', () => {
    const units = unitsOf(
      {
        accounts: [sumOf('331', 0, 160)],
        parties: [ofPartner(sumOf('331', 0, 100), 'p1'), ofPartner(sumOf('331', 0, 50), 'p2')],
      },
      { accounts: [sumOf('331', 20, 0)], parties: [ofPartner(sumOf('331', 20, 0), 'p1')] },
    );
    const parties = [party(Partner, 'p1', 'DT02'), party(Partner, 'p2', 'DT01')];

    const { rows, total } = composePartyBalances(units, parties, options);

    expect(rows).toEqual([
      {
        party: parties[1],
        payrollMasked: false,
        ...figures([0, 50], [0, 0], [0, 50]),
        foreign: null,
      },
      {
        party: parties[0],
        payrollMasked: false,
        ...figures([0, 100], [20, 0], [0, 80]),
        foreign: null,
      },
      { party: null, payrollMasked: false, ...figures([0, 10], [0, 0], [0, 10]), foreign: null },
    ]);
    // QT-35: the row of the account in the trial balance.
    expect(total).toEqual(
      composeTrialBalance([accountOf('331', { tracksPartner: true })], units, DONG_ONLY).total,
    );
  });

  const advances = unitsOf(
    {
      accounts: [sumOf('141', 10, 4)],
      parties: [ofEmployee(sumOf('141', 10, 0), 'e1'), ofEmployee(sumOf('141', 0, 4), 'e2')],
    },
    NONE,
  );
  const people = [party(Employee, 'e1', 'NV01'), party(Employee, 'e2', 'NV02')];

  it('QT-59 d: has one row for every employee, on both sides, for who may not see pay', () => {
    const { rows, total } = composePartyBalances(advances, people, {
      ...options,
      hidesEmployees: true,
    });

    expect(rows).toEqual([
      { party: null, payrollMasked: true, ...figures([10, 4], [0, 0], [10, 4]), foreign: null },
    ]);
    expect(total).toEqual(composePartyBalances(advances, people, options).total);
  });

  it('keeps the kind asked for only', () => {
    expect(
      composePartyBalances(advances, people, { ...options, partyKind: Employee }).rows,
    ).toHaveLength(2);
    expect(composePartyBalances(advances, people, { ...options, partyKind: Partner }).rows).toEqual(
      [],
    );
  });

  it('shows a party without a figure when asked to, never an empty row without a party', () => {
    const units = unitsOf(
      { accounts: [sumOf('331', 0, 0)], parties: [ofPartner(sumOf('331', 0, 0), 'p1')] },
      NONE,
    );
    const parties = [party(Partner, 'p1', 'DT01')];

    expect(composePartyBalances(units, parties, options).rows).toEqual([]);
    expect(
      composePartyBalances(units, parties, { ...options, includeZero: true }).rows.map(
        (row) => row.party?.code,
      ),
    ).toEqual(['DT01']);
  });
});
