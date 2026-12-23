import { EEntryAmountMethod } from '@finny/shared';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { SampleEntryInputDto } from './sample-entry.dto';

const ACCOUNT = '0b4e3a40-8f4c-4c1e-9a55-0a1b2c3d4e5f';

const line = (overrides: object = {}) => ({
  lineNo: 1,
  debitAccountId: ACCOUNT,
  creditAccountId: ACCOUNT,
  amountMethod: EEntryAmountMethod.GoodsAmount,
  description: null,
  ...overrides,
});

const body = (overrides: object = {}) => ({
  code: 'NV063',
  name: 'Trả tiền thuê kho',
  voucherTypeId: null,
  expenseItemId: null,
  description: null,
  keywords: 'thuê kho',
  lines: [line()],
  ...overrides,
});

const without = (input: object, field: string): object =>
  Object.fromEntries(Object.entries(input).filter(([key]) => key !== field));

const propertiesOf = (errors: ValidationError[]): string[] =>
  errors.flatMap((error) => [error.property, ...propertiesOf(error.children ?? [])]);

const refusedOf = async (input: object): Promise<string[]> =>
  propertiesOf(await validate(plainToInstance(SampleEntryInputDto, input)));

describe('SampleEntryInputDto (Bảng 4.11a, 4.11b)', () => {
  it('H04, E01, E04 accept a code of 30, a name of 255 and empty optional fields', async () => {
    expect(await refusedOf(body({ code: 'N'.repeat(30), name: 'a'.repeat(255) }))).toEqual([]);
    expect(
      await refusedOf(body({ keywords: null, lines: [line({ amountMethod: null })] })),
    ).toEqual([]);
  });

  it('R01 lets an empty name through to the 4d check', async () => {
    expect(await refusedOf(body({ name: '' }))).toEqual([]);
  });

  it('R08 lets a missing account through to the 4c check', async () => {
    expect(await refusedOf(body({ lines: [line({ debitAccountId: null })] }))).toEqual([]);
  });

  it('R03, R11 refuse a name of 256 and a code of 31', async () => {
    expect(await refusedOf(body({ name: 'a'.repeat(256) }))).toEqual(['name']);
    expect(await refusedOf(body({ code: 'N'.repeat(31) }))).toEqual(['code']);
  });

  it('R10, R12 refuse an empty code and one with marks or spaces', async () => {
    expect(await refusedOf(body({ code: '' }))).toEqual(['code']);
    expect(await refusedOf(body({ code: 'NV 06!' }))).toEqual(['code']);
    expect(await refusedOf(body({ code: 'NVđ' }))).toEqual(['code']);
  });

  it('E03 accepts letters, digits and - _ .', async () => {
    expect(await refusedOf(body({ code: 'NV-THUE_1.A' }))).toEqual([]);
  });

  it.each([0, -1, 1.5, 'a'])('R17 refuses the line number %p', async (lineNo) => {
    expect(await refusedOf(body({ lines: [line({ lineNo })] }))).toContain('lineNo');
  });

  it('R18 refuses an amount method outside the list', async () => {
    expect(await refusedOf(body({ lines: [line({ amountMethod: 'KHAC' })] }))).toContain(
      'amountMethod',
    );
  });

  it('R16 refuses an account id that is not a UUID', async () => {
    expect(await refusedOf(body({ lines: [line({ creditAccountId: 'x' })] }))).toContain(
      'creditAccountId',
    );
  });

  it('E22, R29 take texts of 1,000 and 100 lines, not one more', async () => {
    const lines = Array.from({ length: 100 }, (_, index) => line({ lineNo: index + 1 }));
    expect(await refusedOf(body({ keywords: 'k'.repeat(1000), lines }))).toEqual([]);
    expect(await refusedOf(body({ keywords: 'k'.repeat(1001) }))).toEqual(['keywords']);
    expect(await refusedOf(body({ lines: [...lines, line({ lineNo: 101 })] }))).toEqual(['lines']);
  });

  it.each(['voucherTypeId', 'expenseItemId'])(
    'refuses a body that leaves out %s: only null says none',
    async (field) => {
      expect(await refusedOf(without(body(), field))).toEqual([field]);
    },
  );

  it.each(['debitAccountId', 'creditAccountId', 'amountMethod'])(
    'refuses a line that leaves out %s',
    async (field) => {
      expect(await refusedOf(body({ lines: [without(line(), field)] }))).toEqual([
        'lines',
        '0',
        field,
      ]);
    },
  );
});
