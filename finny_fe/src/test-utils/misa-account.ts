import type { IMisaAccount } from '@finny/shared';

/** A row of the lookup for tests: 5118 "Doanh thu khác", without a Finny account, as seeded. */
export const makeMisaAccount = (overrides: Partial<IMisaAccount> = {}): IMisaAccount => ({
  id: `misa-${overrides.code ?? '5118'}`,
  code: '5118',
  name: 'Doanh thu khác',
  finnyAccount: null,
  editedBy: null,
  editedAt: null,
  updatedAt: '2026-12-23T02:00:00.000Z',
  ...overrides,
});

/** The Finny account of a row, by its code. */
export const makeMisaTarget = (code: string, name = `Tài khoản ${code}`) => ({
  id: `a-${code}`,
  code,
  name,
});
