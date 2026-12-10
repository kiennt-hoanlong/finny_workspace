import { Prisma } from '@prisma/client';
import { formatOwnershipRatio, toStoredOwnershipRatio } from './ownership-ratio';

describe('ownership ratio', () => {
  it('stores a percentage as a fraction of 1, exactly', () => {
    expect(toStoredOwnershipRatio('92').toString()).toBe('0.92');
    expect(toStoredOwnershipRatio('0.01').toString()).toBe('0.0001');
    expect(toStoredOwnershipRatio('100.00').toString()).toBe('1');
  });

  it('shows a stored fraction as a percentage with two decimals', () => {
    expect(formatOwnershipRatio(new Prisma.Decimal('0.9200'))).toBe('92.00');
    expect(formatOwnershipRatio('0.0001')).toBe('0.01');
    expect(formatOwnershipRatio('1')).toBe('100.00');
    expect(formatOwnershipRatio(null)).toBeNull();
  });
});
