import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ApplyPolicyYearDto, UpdatePolicyChoiceDto } from './policy.dto';

const refusedOf = (type: new () => object, sent: object): string[] =>
  validateSync(plainToInstance(type, sent)).map(({ property }) => property);
const AT = '2027-01-12T03:05:00.000Z';

describe('the version sent with a policy choice (US-04)', () => {
  const sent = { value: '24', legalBasis: 'QC', regulationId: null, reason: null };

  it('H78 takes the time the choice was saved', () => {
    expect(refusedOf(UpdatePolicyChoiceDto, { ...sent, expectedUpdatedAt: AT })).toEqual([]);
  });

  it.each([undefined, null, '2026-W52-1', 5, ''])('R71, R73, R74 refuses %p', (version) => {
    expect(refusedOf(UpdatePolicyChoiceDto, { ...sent, expectedUpdatedAt: version })).toEqual([
      'expectedUpdatedAt',
    ]);
  });

  it('"Áp dụng cho năm" sends none', () => {
    const choices = [{ ...sent, key: 'TOOL_ALLOCATION_MAX_MONTHS' }];

    expect(refusedOf(ApplyPolicyYearDto, { choices })).toEqual([]);
  });
});
