import { CASH_SOURCE_CODE_PATTERN } from '@finny/shared';

import { stripTypedCode } from './catalog-code';

describe('stripTypedCode (FIN-02 mục 2.3 dòng 15)', () => {
  it('keeps only the characters the code rule allows', () => {
    expect(stripTypedCode('DA 2027/01-Ê_x.1', CASH_SOURCE_CODE_PATTERN)).toBe('DA202701-_x.1');
  });

  it('keeps a code that already follows the rule', () => {
    expect(stripTypedCode('DA-2027-01', CASH_SOURCE_CODE_PATTERN)).toBe('DA-2027-01');
  });
});
