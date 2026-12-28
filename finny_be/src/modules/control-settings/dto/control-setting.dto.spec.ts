import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ChangeCeoOptionDto, ChangeControlSettingDto } from './control-setting.dto';

const refusedOf = (type: new () => object, sent: object): string[] =>
  validateSync(plainToInstance(type, sent)).map(({ property }) => property);
const AT = '2027-01-12T03:05:00.000Z';

describe.each([
  ['a parameter', ChangeControlSettingDto],
  ['a CEO option', ChangeCeoOptionDto],
])('the version sent with %s (US-16)', (_case, type) => {
  const sent = { value: 15, ...(type === ChangeControlSettingDto && { reason: 'x' }) };

  it.each([null, AT])('H01, H02 takes %p', (expectedUpdatedAt) => {
    expect(refusedOf(type, { ...sent, expectedUpdatedAt })).toEqual([]);
  });

  it('R01 refuses a save without one', () => {
    expect(refusedOf(type, sent)).toEqual(['expectedUpdatedAt']);
  });

  it.each(['2026-W52-1', 5, ''])('R04 refuses %p', (expectedUpdatedAt) => {
    expect(refusedOf(type, { ...sent, expectedUpdatedAt })).toEqual(['expectedUpdatedAt']);
  });
});
