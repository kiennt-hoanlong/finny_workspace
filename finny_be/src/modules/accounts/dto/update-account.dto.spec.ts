import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UpdateAccountDto } from './update-account.dto';

const refusedOf = (sent: object): string[] =>
  validateSync(plainToInstance(UpdateAccountDto, sent)).map(({ property }) => property);

describe('the version sent with "Sửa" (US-01)', () => {
  it('takes the `updatedAt` the account was read with', () => {
    expect(refusedOf({ name: 'Tên', expectedUpdatedAt: '2027-01-12T03:05:00.000Z' })).toEqual([]);
  });

  it('R69 refuses a save without one', () => {
    expect(refusedOf({ name: 'Tên' })).toEqual(['expectedUpdatedAt']);
  });

  it.each(['2026-W52-1', 'hôm qua', '', 5, null])('R70 refuses %p', (expectedUpdatedAt) => {
    expect(refusedOf({ name: 'Tên', expectedUpdatedAt })).toEqual(['expectedUpdatedAt']);
  });
});
