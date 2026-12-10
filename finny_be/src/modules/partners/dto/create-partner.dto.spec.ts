import { randomUUID } from 'node:crypto';
import { EPartnerStatus } from '@finny/shared';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePartnerDto } from './create-partner.dto';
import { UpdatePartnerDto } from './update-partner.dto';

/** What the ValidationPipe makes of a body: the DTO a service gets, and the fields it refuses. */
const read = async <T extends object>(
  cls: new () => T,
  body: object,
): Promise<{ dto: T; refused: string[] }> => {
  const dto = plainToInstance(cls, body);
  const errors = await validate(dto);
  return { dto, refused: errors.map((error) => error.property) };
};

const minimal = { code: 'NCC0001', name: 'An Phát' };
const someId = randomUUID();

describe('CreatePartnerDto', () => {
  it('puts the codes in their stored form, and blank text as none', async () => {
    const { dto, refused } = await read(CreatePartnerDto, {
      code: '  ncc-01.a_b ',
      name: '  Công ty An Phát ',
      shortName: '   ',
      contactName: '  Chị Lan ',
      taxCode: ' 0101234567-abc ',
      address: '   ',
      phone: '',
      email: ' Ke.Toan@AnPhat.VN ',
      note: null,
    });

    expect(refused).toEqual([]);
    expect(dto).toMatchObject({
      code: 'NCC-01.A_B',
      name: 'Công ty An Phát',
      shortName: null,
      contactName: 'Chị Lan',
      taxCode: '0101234567-ABC',
      address: null,
      phone: null,
      email: 'ke.toan@anphat.vn',
      note: null,
    });
  });

  it('reads a blank email or tax code as none', async () => {
    const { dto, refused } = await read(CreatePartnerDto, { ...minimal, email: ' ', taxCode: '' });

    expect(refused).toEqual([]);
    expect(dto).toMatchObject({ email: null, taxCode: null });
  });

  it.each([
    ['code', { code: 'NCC 01' }],
    ['code', { code: '-NCC' }],
    ['code', { code: 'ĐỐITÁC' }],
    ['code', { code: 'N'.repeat(21) }],
    ['code', { code: 42 }],
    ['name', { name: '   ' }],
    ['name', { name: null }],
    ['shortName', { shortName: 'x'.repeat(101) }],
    ['kind', { kind: null }],
    ['kind', { kind: 'COMPANY' }],
    ['isCustomer', { isCustomer: 'yes' }],
    ['taxCode', { taxCode: '0101/234' }],
    ['email', { email: 'ke.toan' }],
    ['receivableCreditDays', { receivableCreditDays: -1 }],
    ['receivableCreditDays', { receivableCreditDays: 1000 }],
    ['receivableCreditDays', { receivableCreditDays: 1.5 }],
    ['payableCreditDays', { payableCreditDays: '30' }],
    ['payableCreditDays', { payableCreditDays: -1 }],
    ['groupIds', { groupIds: null }],
    ['groupIds', { groupIds: ['VPP'] }],
    ['groupIds', { groupIds: [someId, someId] }],
    ['groupIds', { groupIds: Array.from({ length: 21 }, () => randomUUID()) }],
    ['internalCompanyId', { internalCompanyId: 'MINDRA' }],
  ])('refuses %s in %j', async (field, change) => {
    expect((await read(CreatePartnerDto, { ...minimal, ...change })).refused).toEqual([field]);
  });
});

describe('UpdatePartnerDto', () => {
  it('takes an empty body, and null for the fields that have a none', async () => {
    const empty = await read(UpdatePartnerDto, {});
    const cleared = await read(UpdatePartnerDto, {
      taxCode: null,
      address: null,
      email: null,
      receivableCreditDays: null,
      payableCreditDays: null,
      internalCompanyId: null,
    });

    expect(empty.refused).toEqual([]);
    expect(cleared.refused).toEqual([]);
    expect(cleared.dto).toMatchObject({
      taxCode: null,
      address: null,
      email: null,
      receivableCreditDays: null,
      payableCreditDays: null,
      internalCompanyId: null,
    });
  });

  it.each([
    ['name', { name: null }],
    ['kind', { kind: null }],
    ['isSupplier', { isSupplier: null }],
    ['groupIds', { groupIds: null }],
    ['status', { status: null }],
    ['status', { status: EPartnerStatus.Merged }],
  ])('refuses %s in %j', async (field, change) => {
    expect((await read(UpdatePartnerDto, change)).refused).toEqual([field]);
  });

  it.each([EPartnerStatus.Active, EPartnerStatus.Inactive])(
    'takes the status %s, which a user sets by hand',
    async (status) => {
      expect((await read(UpdatePartnerDto, { status })).refused).toEqual([]);
    },
  );
});
