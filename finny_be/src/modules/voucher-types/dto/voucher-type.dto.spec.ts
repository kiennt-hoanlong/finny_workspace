import { ENumberResetCycle, ERetentionPeriod } from '@finny/shared';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { VoucherTypeInputDto } from './voucher-type.dto';

const refusedOf = async (body: object): Promise<string[]> => {
  const errors = await validate(plainToInstance(VoucherTypeInputDto, body));
  return errors.map((error) => error.property);
};

const body = {
  code: 'PT',
  name: 'Phiếu thu',
  defaultPrefix: 'PT',
  moduleCode: null,
  tt99FormNo: null,
  isCustomForm: false,
  retention: ERetentionPeriod.TenYears,
  isDirectPosting: true,
  defaultResetCycle: ENumberResetCycle.Yearly,
  suggestedPattern: null,
  suggestedSeqLength: null,
};

describe('VoucherTypeInputDto retention', () => {
  it('lets an empty retention through to the 3c check', async () => {
    expect(await refusedOf({ ...body, retention: null })).toEqual([]);
  });

  it('refuses a body without the retention key', async () => {
    const withoutRetention: Partial<typeof body> = { ...body };
    delete withoutRetention.retention;

    expect(await refusedOf(withoutRetention)).toEqual(['retention']);
  });
});

describe('VoucherTypeInputDto code (FIN-02 mục 2.3 dòng 15)', () => {
  it('H43 takes letters without marks, digits and - _ .', async () => {
    expect(await refusedOf({ ...body, code: 'PC-01_a.b' })).toEqual([]);
  });

  it.each(['PHIẾU', 'PC 01', 'PC/01'])('R53 refuses the code "%s"', async (code) => {
    expect(await refusedOf({ ...body, code })).toEqual(['code']);
  });
});
