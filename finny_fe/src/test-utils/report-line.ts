import { EReportLineMethod, EReportSign, EReportTemplate, EReportTerm } from '@finny/shared';

import type { IReportLine, IReportLineAccount } from '@finny/shared';

/** A report line for tests: B01 134 under 130, no account yet. */
export const makeReportLine = (overrides: Partial<IReportLine> = {}): IReportLine => ({
  id: 'rl-134',
  template: EReportTemplate.B01,
  code: '134',
  name: '4. Phải thu theo tiến độ hợp đồng xây dựng',
  parentId: null,
  isTotal: false,
  formula: null,
  isNegative: false,
  accountCount: 0,
  isAssignable: true,
  ...overrides,
});

/** A row under a report line for tests: 131, per partner, plus, short term, added by a user. */
export const makeReportLineAccount = (
  overrides: Partial<IReportLineAccount> = {},
): IReportLineAccount => ({
  id: 'rla-g1',
  account: { id: 'acc-131', code: '131', name: 'Phải thu của khách hàng' },
  method: EReportLineMethod.DebitBalanceByPartner,
  contraAccount: null,
  sign: EReportSign.Plus,
  term: EReportTerm.Short,
  isSeeded: false,
  updatedAt: '2026-12-23T02:00:00.000Z',
  ...overrides,
});
