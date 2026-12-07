import { EProductStatus } from '@finny/shared';

import { createProductSchema, productFilterSchema } from './schemas';

describe('createProductSchema', () => {
  it('accepts a valid product', () => {
    const result = createProductSchema.safeParse({
      name: 'Coffee',
      price: 5,
      status: EProductStatus.Active,
    });
    expect(result.success).toBe(true);
  });

  it('rejects a non-positive price with an i18n key as message', () => {
    const result = createProductSchema.safeParse({
      name: 'Coffee',
      price: 0,
      status: EProductStatus.Active,
    });
    expect(result.error?.issues[0]?.message).toBe('validation.positive');
  });
});

describe('productFilterSchema', () => {
  it('falls back to defaults for invalid query values', () => {
    expect(productFilterSchema.parse({ page: 'abc' })).toEqual({ page: 1, q: '' });
  });
});
