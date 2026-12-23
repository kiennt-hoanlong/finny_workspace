import { ENumberResetCycle, NUMBERING_PATTERN_MAX_LENGTH } from '@finny/shared';

import { numberingRuleFormSchema } from './schemas';

describe('numberingRuleFormSchema', () => {
  it('R32 tells a pattern over 60 characters in the words of the locale files', () => {
    const pattern = `{PREFIX}-{YYYY}-{SEQ}${'-'.repeat(NUMBERING_PATTERN_MAX_LENGTH)}`;

    const result = numberingRuleFormSchema.safeParse({
      latestNumber: '',
      prefix: 'PT',
      pattern,
      seqLength: 5,
      resetCycle: ENumberResetCycle.Yearly,
      startNumber: 1,
      effectiveFrom: '2027-01-01',
    });

    const messages = result.error?.issues
      .filter((issue) => issue.path[0] === 'pattern')
      .map((issue) => issue.message);
    expect(messages).toContain('numberingRule:error.patternTooLong');
  });
});
