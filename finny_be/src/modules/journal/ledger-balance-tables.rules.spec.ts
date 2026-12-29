import { EBalanceNature, ELedgerPartyKind, IBalanceFigures, ILedgerParty } from '@finny/shared';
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
const { Debit, Credit, Both } = EBalanceNature;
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
  balanceNature: Debit,
  ...over,
});
/** Dual and kept by partner, as 131 and 331 are. */
const byPartner = (id: string, over: Partial<ITrialBalanceAccount> = {}) =>
  accountOf(id, { tracksPartner: true, balanceNature: Both, ...over });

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
  composeBalanceUnits(
    { opening, period },
    { currencyCode, countedPartnerOf: (id) => kept[id] ?? id },
  );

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

    const { rows, total } = composeTrialBalance([byPartner('131')], units, DONG_ONLY);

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
    const accounts = [byPartner('331')];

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

    expect(composeTrialBalance([byPartner('331')], units, DONG_ONLY).total).toMatchObject({
      openingDebit: 25,
      openingCredit: 100,
    });
  });

  it('adds up the children of a parent, and what 4111 holds itself (QT-34)', () => {
    const accounts = [
      accountOf('411', { balanceNature: Credit }),
      accountOf('4111', { balanceNature: Credit, parentId: '411' }),
      accountOf('41111', { balanceNature: Credit, parentId: '4111' }),
      accountOf('4112', { balanceNature: Credit, parentId: '411' }),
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
    // 4112 stands on the other side, and 411 is not dual.
    expect(rows[3]).toMatchObject(figures([5, 0], [0, 0], [5, 0]));
    expect(rows[0]).toMatchObject(figures([0, 115], [0, 3], [0, 118]));
    // The roots only: a child already counts in its parent.
    expect(total).toMatchObject(figures([0, 115], [0, 3], [0, 118]));
  });

  describe('QT-73, Bảng 3.5: the side a balance stands on', () => {
    /** The closing debit and credit of each row, and of "Tổng cộng", over these balances. */
    const closingsOf = (accounts: ITrialBalanceAccount[], sums: IBalanceSums) => {
      const { rows, total } = composeTrialBalance(accounts, unitsOf(sums, NONE), DONG_ONLY);
      const sidesOf = ({ closingDebit, closingCredit }: IBalanceFigures) => [
        closingDebit,
        closingCredit,
      ];
      return {
        rows: Object.fromEntries(rows.map((row) => [row.account.code, sidesOf(row)])),
        total: sidesOf(total),
      };
    };
    const dual = (id: string, parentId: string | null = null) =>
      accountOf(id, { parentId, balanceNature: Both });

    it('a dual account without parties: one balance for each detail account, never set off', () => {
      const taxes = [dual('333'), dual('3331', '333'), dual('33311', '3331'), dual('3334', '333')];

      expect(
        closingsOf(taxes, {
          accounts: [sumOf('33311', 0, 50_000_000), sumOf('3334', 10_000_000, 0)],
          parties: [],
        }).rows,
      ).toEqual({
        333: [10_000_000, 50_000_000],
        3331: [0, 50_000_000],
        33311: [0, 50_000_000],
        3334: [10_000_000, 0],
      });
    });

    it('what is posted on a dual parent counts as one more detail account (QT-34)', () => {
      expect(
        closingsOf([dual('3334'), dual('33341', '3334')], {
          accounts: [sumOf('3334', 0, 50_000_000), sumOf('33341', 10_000_000, 0)],
          parties: [],
        }).rows,
      ).toEqual({ 3334: [10_000_000, 50_000_000], 33341: [10_000_000, 0] });
    });

    it('what is posted on a parent is in its balance, next to its children (QT-34)', () => {
      expect(
        closingsOf(
          [
            accountOf('642'),
            accountOf('6427', { parentId: '642' }),
            accountOf('64271', { parentId: '6427' }),
          ],
          { accounts: [sumOf('6427', 4_000_000, 0), sumOf('64271', 1_000_000, 0)], parties: [] },
        ).rows,
      ).toEqual({ 642: [5_000_000, 0], 6427: [5_000_000, 0], 64271: [1_000_000, 0] });
    });

    it.each([Credit, null])(
      'an account that is not dual (nature %s): one balance, on the side it stands on',
      (balanceNature) => {
        const profit = [
          accountOf('421', { balanceNature }),
          accountOf('4211', { balanceNature, parentId: '421' }),
          accountOf('4212', { balanceNature, parentId: '421' }),
        ];

        expect(
          closingsOf(profit, {
            accounts: [sumOf('4211', 0, 100_000_000), sumOf('4212', 30_000_000, 0)],
            parties: [],
          }).rows,
        ).toEqual({ 421: [0, 70_000_000], 4211: [0, 100_000_000], 4212: [30_000_000, 0] });
      },
    );

    it('its partners are set off against each other when it is not dual, as 344', () => {
      const deposits = {
        accounts: [sumOf('344', 5, 30)],
        parties: [ofPartner(sumOf('344', 0, 30), 'p1'), ofPartner(sumOf('344', 5, 0), 'p2')],
      };

      expect(closingsOf([byPartner('344', { balanceNature: Credit })], deposits).rows).toEqual({
        344: [0, 25],
      });
      expect(closingsOf([byPartner('344')], deposits).rows).toEqual({ 344: [5, 30] });
    });

    it('a dual account no longer kept by partner is one balance, whoever its lines named', () => {
      expect(
        closingsOf([dual('3383')], {
          accounts: [sumOf('3383', 5, 8)],
          parties: [ofPartner(sumOf('3383', 5, 0), 'p1'), ofPartner(sumOf('3383', 0, 8), 'p2')],
        }).rows,
      ).toEqual({ 3383: [0, 3] });
    });

    it('each account goes by its own nature, and "Tổng cộng" is the same on both sides', () => {
      const accounts = [
        accountOf('112'),
        dual('138'),
        accountOf('1381', { parentId: '138' }),
        byPartner('1388', { parentId: '138' }),
        accountOf('421', { balanceNature: Credit }),
        accountOf('911'),
      ];

      expect(
        closingsOf(accounts, {
          accounts: [
            sumOf('112', 100, 40),
            sumOf('1381', 7, 9),
            sumOf('1388', 20, 6),
            sumOf('421', 3, 71),
            sumOf('911', 5, 9),
          ],
          parties: [ofPartner(sumOf('1388', 20, 0), 'p1'), ofPartner(sumOf('1388', 0, 6), 'p2')],
        }),
      ).toEqual({
        rows: {
          112: [60, 0],
          138: [20, 8],
          1381: [0, 2],
          1388: [20, 6],
          421: [0, 68],
          911: [0, 4],
        },
        total: [80, 80],
      });
    });

    it('opening and closing may stand on different sides, the movements keep both', () => {
      const { rows } = composeTrialBalance(
        [accountOf('421', { balanceNature: Credit }), accountOf('4212', { parentId: '421' })],
        unitsOf(
          { accounts: [sumOf('4212', 0, 10)], parties: [] },
          { accounts: [sumOf('4212', 45, 5)], parties: [] },
        ),
        DONG_ONLY,
      );

      expect(rows).toMatchObject([
        figures([0, 10], [45, 5], [30, 0]),
        figures([0, 10], [45, 5], [30, 0]),
      ]);
    });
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

    it('stay over children that have one: 421 when 4211 and 4212 come to 0', () => {
      const { rows } = composeTrialBalance(
        ['421', '4211', '4212'].map((id) =>
          accountOf(id, { balanceNature: Credit, parentId: id === '421' ? null : '421' }),
        ),
        unitsOf({ accounts: [sumOf('4211', 0, 100), sumOf('4212', 100, 0)], parties: [] }, NONE),
        DONG_ONLY,
      );

      expect(rows).toMatchObject([
        { account: { code: '421' }, closingDebit: 0, closingCredit: 0 },
        { account: { code: '4211' }, closingDebit: 0, closingCredit: 100 },
        { account: { code: '4212' }, closingDebit: 100, closingCredit: 0 },
      ]);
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

  it('sets the figures of a currency off as those in dong (Bảng 3.5)', () => {
    const dollars = (debit: number, credit: number) =>
      sumOf('344', debit * 25_000, credit * 25_000, ['USD', debit, credit]);
    const units = unitsOf(
      {
        accounts: [dollars(5, 30)],
        parties: [ofPartner(dollars(5, 0), 'p1'), ofPartner(dollars(0, 30), 'p2')],
      },
      NONE,
      { currencyCode: 'USD' },
    );
    const foreignOf = (balanceNature: EBalanceNature) =>
      composeTrialBalance([byPartner('344', { balanceNature })], units, {
        showsForeign: true,
        includeZero: false,
      }).total.foreign;

    expect(foreignOf(Credit)).toMatchObject({ closingDebit: '0.00', closingCredit: '25.00' });
    expect(foreignOf(Both)).toMatchObject({ closingDebit: '5.00', closingCredit: '30.00' });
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
  const payable = [byPartner('331')];

  it('has one row for each partner by code, then what has no partner', () => {
    const units = unitsOf(
      {
        accounts: [sumOf('331', 0, 160)],
        parties: [ofPartner(sumOf('331', 0, 100), 'p1'), ofPartner(sumOf('331', 0, 50), 'p2')],
      },
      { accounts: [sumOf('331', 20, 0)], parties: [ofPartner(sumOf('331', 20, 0), 'p1')] },
    );
    const parties = [party(Partner, 'p1', 'DT02'), party(Partner, 'p2', 'DT01')];

    const { rows, total } = composePartyBalances({ accounts: payable, units, parties }, options);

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
    expect(total).toEqual(composeTrialBalance(payable, units, DONG_ONLY).total);
  });

  describe('QT-35: "Tổng cộng" is the row of the account in the trial balance', () => {
    const parties = [party(Partner, 'p1', 'DT01'), party(Partner, 'p2', 'DT02')];
    /** The closing sides of each row, and of the total once held against the trial balance. */
    const closingsOf = (accounts: ITrialBalanceAccount[], sums: IBalanceSums) => {
      const units = unitsOf(sums, NONE);
      const table = composePartyBalances({ accounts, units, parties }, options);
      expect(table.total).toEqual(composeTrialBalance(accounts, units, DONG_ONLY).total);
      return [...table.rows, table.total].map(({ closingDebit, closingCredit }) => [
        closingDebit,
        closingCredit,
      ]);
    };

    it('one balance for 244, which is not dual, over partners on both sides', () => {
      expect(
        closingsOf([byPartner('244', { balanceNature: Debit })], {
          accounts: [sumOf('244', 30, 5)],
          parties: [ofPartner(sumOf('244', 30, 0), 'p1'), ofPartner(sumOf('244', 0, 5), 'p2')],
        }),
      ).toEqual([
        [30, 0],
        [0, 5],
        [25, 0],
      ]);
    });

    it('one balance for a partner of 244 too, over the accounts under it', () => {
      // The table is of 244 and what is under it: the parent of 244 is not among its accounts.
      const accounts = ['244', '2441', '2442'].map((id) =>
        byPartner(id, { balanceNature: Debit, parentId: id === '244' ? '24' : '244' }),
      );

      expect(
        closingsOf(accounts, {
          accounts: [sumOf('2441', 9, 0), sumOf('2442', 0, 4)],
          parties: [ofPartner(sumOf('2441', 9, 0), 'p1'), ofPartner(sumOf('2442', 0, 4), 'p1')],
        }),
      ).toEqual([
        [5, 0],
        [5, 0],
      ]);
    });

    it('both sides for 1388, with what was posted on it before it had children', () => {
      expect(
        closingsOf([byPartner('1388'), byPartner('13881', { parentId: '1388' })], {
          accounts: [sumOf('1388', 20, 0), sumOf('13881', 0, 6)],
          parties: [ofPartner(sumOf('1388', 20, 0), 'p1'), ofPartner(sumOf('13881', 0, 6), 'p1')],
        }),
      ).toEqual([
        [20, 6],
        [20, 6],
      ]);
    });

    it('by the nature of each account under it, down to what a partner has on several', () => {
      const accounts = [
        byPartner('1388'),
        byPartner('13881', { parentId: '1388', balanceNature: Debit }),
        byPartner('13882', { parentId: '1388' }),
      ];

      expect(
        closingsOf(accounts, {
          accounts: [sumOf('13881', 9, 4), sumOf('13882', 1, 7)],
          parties: [
            ofPartner(sumOf('13881', 9, 0), 'p1'),
            ofPartner(sumOf('13881', 0, 4), 'p2'),
            ofPartner(sumOf('13882', 0, 7), 'p1'),
            ofPartner(sumOf('13882', 1, 0), 'p2'),
          ],
        }),
      ).toEqual([
        [9, 7],
        [1, 4],
        // 13881 is one balance of 5: its two partners are set off there.
        [6, 7],
      ]);
    });
  });

  const advances = unitsOf(
    {
      accounts: [sumOf('141', 10, 4)],
      parties: [ofEmployee(sumOf('141', 10, 0), 'e1'), ofEmployee(sumOf('141', 0, 4), 'e2')],
    },
    NONE,
  );
  const people = [party(Employee, 'e1', 'NV01'), party(Employee, 'e2', 'NV02')];
  const advanced = {
    accounts: [accountOf('141', { requiresEmployee: true, balanceNature: Both })],
    units: advances,
    parties: people,
  };

  it('QT-59 d: has one row for every employee, on both sides, for who may not see pay', () => {
    const { rows, total } = composePartyBalances(advanced, { ...options, hidesEmployees: true });

    expect(rows).toEqual([
      { party: null, payrollMasked: true, ...figures([10, 4], [0, 0], [10, 4]), foreign: null },
    ]);
    expect(total).toEqual(composePartyBalances(advanced, options).total);
  });

  it('keeps the kind asked for only, in the total too', () => {
    const facts = {
      accounts: [byPartner('1388')],
      units: unitsOf(
        {
          accounts: [sumOf('1388', 20, 6)],
          parties: [ofPartner(sumOf('1388', 20, 0), 'p1'), ofEmployee(sumOf('1388', 0, 6), 'e1')],
        },
        NONE,
      ),
      parties: [party(Partner, 'p1', 'DT01'), party(Employee, 'e1', 'NV01')],
    };
    const closingsOf = (partyKind: ELedgerPartyKind, hidesEmployees = false) => {
      const { rows, total } = composePartyBalances(facts, {
        ...options,
        partyKind,
        hidesEmployees,
      });
      return [
        ...rows.map((row) => [row.party?.code, row.closingDebit, row.closingCredit]),
        ['total', total.closingDebit, total.closingCredit],
      ];
    };

    expect(closingsOf(Partner)).toEqual([
      ['DT01', 20, 0],
      ['total', 20, 0],
    ]);
    expect(closingsOf(Employee)).toEqual([
      ['NV01', 0, 6],
      ['total', 0, 6],
    ]);
    expect(closingsOf(Partner, true)).toEqual(closingsOf(Partner));
  });

  it('shows a party without a figure when asked to, never an empty row without a party', () => {
    const units = unitsOf(
      { accounts: [sumOf('331', 0, 0)], parties: [ofPartner(sumOf('331', 0, 0), 'p1')] },
      NONE,
    );
    const facts = { accounts: payable, units, parties: [party(Partner, 'p1', 'DT01')] };

    expect(composePartyBalances(facts, options).rows).toEqual([]);
    expect(
      composePartyBalances(facts, { ...options, includeZero: true }).rows.map(
        (row) => row.party?.code,
      ),
    ).toEqual(['DT01']);
  });
});
