import { ECashFlowDirection } from '@finny/shared';

import type { ICashFlowMapping } from '@finny/shared';

/** A row of the cash flow mapping for tests: N1, Tiền ra, 331, NV060, line 21, added by a user. */
export const makeCashFlowMapping = (
  overrides: Partial<ICashFlowMapping> = {},
): ICashFlowMapping => ({
  id: 'cfm-n1',
  direction: ECashFlowDirection.Out,
  contraAccount: { id: 'acc-331', code: '331', name: 'Phải trả cho người bán' },
  sampleEntry: { id: 'se-nv060', code: 'NV060', name: 'Trả tiền mua máy tính' },
  indicator: { id: 'rl-21', code: '21', name: 'Tiền chi để mua sắm, xây dựng TSCĐ' },
  isSeeded: false,
  updatedByName: 'Trần Thị B',
  updatedAt: '2027-02-14T03:05:00.000Z',
  ...overrides,
});
