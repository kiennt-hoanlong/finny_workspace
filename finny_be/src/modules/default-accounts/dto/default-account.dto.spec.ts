import { EDefaultAccountScope, EEntryLineRole, EEntrySide } from '@finny/shared';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DefaultAccountInputDto } from './default-account.dto';

const body = {
  scope: EDefaultAccountScope.Shared,
  voucherTypeId: null,
  transactionKind: null,
  lineRole: EEntryLineRole.Cash,
  side: EEntrySide.Credit,
  accountId: '0b4e3a40-8f4c-4c1e-9a55-0a1b2c3d4e5f',
};

const without = (input: object, field: string): object =>
  Object.fromEntries(Object.entries(input).filter(([key]) => key !== field));

const refusedOf = async (input: object): Promise<string[]> =>
  (await validate(plainToInstance(DefaultAccountInputDto, input))).map((error) => error.property);

describe('DefaultAccountInputDto (Bảng 4.12)', () => {
  it('E17 takes a row for any voucher type and any kind', async () => {
    expect(await refusedOf(body)).toEqual([]);
  });

  it('R30, R31, R32 let empty required fields through to the 3b check', async () => {
    expect(await refusedOf({ ...body, lineRole: null, side: null, accountId: null })).toEqual([]);
  });

  it.each([
    ['lineRole', 'KHAC'],
    ['transactionKind', 'KHAC'],
    ['side', 'BOTH'],
    ['scope', 'GROUP'],
  ])('R38 refuses %s outside its list', async (field, value) => {
    expect(await refusedOf({ ...body, [field]: value })).toEqual([field]);
  });

  it.each(['voucherTypeId', 'transactionKind', 'lineRole', 'side', 'accountId'])(
    'refuses a body that leaves out %s: only null says empty',
    async (field) => {
      expect(await refusedOf(without(body, field))).toEqual([field]);
    },
  );
});
