import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PartnerGroupQueryDto } from './partner-group-query.dto';
import { PartnerQueryDto } from './partner-query.dto';

/** What the ValidationPipe makes of a query string, where every value arrives as text. */
const read = async <T extends object>(
  cls: new () => T,
  query: Record<string, string>,
): Promise<{ dto: T; refused: string[] }> => {
  const dto = plainToInstance(cls, query);
  const errors = await validate(dto);
  return { dto, refused: errors.map((error) => error.property) };
};

describe('PartnerQueryDto', () => {
  it('reads the flags, a trimmed search text and a tax code in its stored form', async () => {
    const { dto, refused } = await read(PartnerQueryDto, {
      q: '  an phát ',
      taxCode: ' 0101234567-abc ',
      isCustomer: 'true',
      isSupplier: 'false',
      isInternal: 'false',
      source: 'EXCEL',
      sort: 'name',
      direction: 'desc',
      page: '2',
      limit: '10',
    });

    expect(refused).toEqual([]);
    expect(dto).toMatchObject({
      q: 'an phát',
      taxCode: '0101234567-ABC',
      isCustomer: true,
      isSupplier: false,
      isInternal: false,
      source: 'EXCEL',
      sort: 'name',
      direction: 'desc',
      page: 2,
      limit: 10,
    });
  });

  it.each([
    ['isCustomer', { isCustomer: 'yes' }],
    ['kind', { kind: 'COMPANY' }],
    ['status', { status: 'DELETED' }],
    ['groupId', { groupId: 'VPP' }],
    ['isInternal', { isInternal: '1' }],
    ['source', { source: 'IMPORT' }],
    ['sort', { sort: 'phone' }],
    ['direction', { direction: 'up' }],
    ['q', { q: 'x'.repeat(101) }],
  ])('refuses %s in %j', async (field, query) => {
    expect((await read(PartnerQueryDto, query)).refused).toEqual([field]);
  });
});

describe('PartnerGroupQueryDto', () => {
  it('reads the active flag', async () => {
    const { dto, refused } = await read(PartnerGroupQueryDto, { isActive: 'false' });

    expect(refused).toEqual([]);
    expect(dto.isActive).toBe(false);
  });

  it('refuses a flag that is neither true nor false', async () => {
    expect((await read(PartnerGroupQueryDto, { isActive: '1' })).refused).toEqual(['isActive']);
  });
});
