import { ERetentionPeriod } from '@finny/shared';

import { voucherTypeFormSchema } from './schemas';
import { toVoucherTypeFormValues } from './voucher-type-view';

import type { IVoucherTypeFormValues } from './schemas';

/** The first issue of each field: the one its sentence is about. */
const issuesOf = (values: Partial<IVoucherTypeFormValues>): string[] => {
  const { error } = voucherTypeFormSchema.safeParse({
    ...toVoucherTypeFormValues(null),
    ...values,
  });
  const issues = error?.issues ?? [];
  return issues
    .filter(({ path }, index) => issues.findIndex((other) => other.path[0] === path[0]) === index)
    .map(({ path, message }) => `${path.join('.')}: ${message}`)
    .toSorted();
};

const FILLED = {
  code: 'PBH',
  name: 'Phiếu bán hàng',
  defaultPrefix: 'PBH',
  retention: ERetentionPeriod.TenYears,
};
const NO_PREFIX = 'defaultPrefix: numberingRule:issue.PREFIX_MISSING';

describe('voucherTypeFormSchema (4.10 3c, 3d, 3g; FIN-01 mục 6 dòng 8)', () => {
  it('US-08 H53 tells every empty field and the suggested number at once', () => {
    expect(issuesOf({ code: '', name: '', retention: '', defaultPrefix: '' })).toEqual([
      'code: error.codeRequired',
      NO_PREFIX,
      'name: error.VOUCHER_TYPE_NAME_REQUIRED',
      'retention: error.VOUCHER_TYPE_RETENTION_REQUIRED',
    ]);
  });

  it.each(['99', '2', 'x', '4.5'])(
    'US-08 E69 tells the length %s beside the missing prefix',
    (length) => {
      expect(issuesOf({ ...FILLED, defaultPrefix: '', suggestedSeqLength: length })).toEqual([
        NO_PREFIX,
        'suggestedSeqLength: numberingRule:issue.LENGTH_OUT_OF_RANGE',
      ]);
    },
  );

  it('tells a retention too short for posting beside a wrong length (3i)', () => {
    const retention = ERetentionPeriod.FiveYears;
    expect(
      issuesOf({ ...FILLED, retention, isDirectPosting: true, suggestedSeqLength: '99' }),
    ).toEqual([
      'retention: error.VOUCHER_TYPE_RETENTION_TOO_SHORT',
      'suggestedSeqLength: numberingRule:issue.LENGTH_OUT_OF_RANGE',
    ]);
  });

  it('gives what the backend takes, the empty boxes as null', () => {
    const values = { ...toVoucherTypeFormValues(null), ...FILLED, suggestedSeqLength: '' };
    expect(voucherTypeFormSchema.parse(values)).toMatchObject({
      retention: ERetentionPeriod.TenYears,
      suggestedSeqLength: null,
      tt99FormNo: null,
    });
    expect(voucherTypeFormSchema.parse({ ...values, suggestedSeqLength: '6' })).toMatchObject({
      suggestedSeqLength: 6,
    });
  });
});
