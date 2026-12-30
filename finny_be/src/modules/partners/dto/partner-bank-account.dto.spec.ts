import { randomUUID } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePartnerBankAccountDto } from './create-partner-bank-account.dto';
import { UpdatePartnerBankAccountDto } from './update-partner-bank-account.dto';

/** What the ValidationPipe makes of a body: the DTO a service gets, and the fields it refuses. */
const read = async <T extends object>(
  cls: new () => T,
  body: object,
): Promise<{ dto: T; refused: string[] }> => {
  const dto = plainToInstance(cls, body);
  const errors = await validate(dto);
  return { dto, refused: errors.map((error) => error.property) };
};

const minimal = { bankId: randomUUID(), accountNo: '0011004567890', accountHolder: 'An Phát' };

describe('CreatePartnerBankAccountDto', () => {
  it('stores the number and the holder trimmed, and a blank branch as none', async () => {
    const { dto, refused } = await read(CreatePartnerBankAccountDto, {
      ...minimal,
      accountNo: ' 0011004567890 ',
      accountHolder: '  CONG TY AN PHAT ',
      branch: '   ',
    });

    expect(refused).toEqual([]);
    expect(dto).toMatchObject({
      accountNo: '0011004567890',
      accountHolder: 'CONG TY AN PHAT',
      branch: null,
    });
  });

  it.each([
    ['minhan6868', 'MINHAN6868'],
    ['a'.repeat(34), 'A'.repeat(34)],
    ['1', '1'],
  ])('stores %s as %s, at any bank (QT-27.1 b)', async (accountNo, stored) => {
    const { dto, refused } = await read(CreatePartnerBankAccountDto, { ...minimal, accountNo });

    expect(refused).toEqual([]);
    expect(dto.accountNo).toBe(stored);
  });

  it('takes a bank typed in, its SWIFT code in upper case without spaces (QT-27.1 d)', async () => {
    const { dto, refused } = await read(CreatePartnerBankAccountDto, {
      ...minimal,
      foreignBank: { name: ' Deutsche Bank ', swiftCode: 'deut deff xxx' },
      accountNo: 'de89370400440532013000',
    });

    expect(refused).toEqual([]);
    expect(dto).toMatchObject({
      foreignBank: { name: 'Deutsche Bank', swiftCode: 'DEUTDEFFXXX' },
      accountNo: 'DE89370400440532013000',
    });
  });

  it.each([
    ['accountNo', { accountNo: 'DE89 3704 0044 0532 0130 00' }],
    ['foreignBank', { foreignBank: { name: 'Deutsche Bank', swiftCode: 'DEUTDEF' } }],
    ['foreignBank', { foreignBank: { name: '  ', swiftCode: 'DEUTDEFF' } }],
    ['foreignBank', { foreignBank: 'Deutsche Bank' }],
  ])('refuses a wrong %s at a bank typed in', async (field, change) => {
    const foreign = { foreignBank: { name: 'Deutsche Bank', swiftCode: 'DEUTDEFF' } };
    const { refused } = await read(CreatePartnerBankAccountDto, {
      ...minimal,
      ...foreign,
      accountNo: 'DE89370400440532013000',
      ...change,
    });

    expect(refused).toEqual([field]);
  });

  it('asks for the bank, the number and the holder', async () => {
    const { refused } = await read(CreatePartnerBankAccountDto, {});

    expect(refused).toEqual(['bankId', 'accountNo', 'accountHolder']);
  });

  it.each([
    ['accountNo', { accountNo: '0011-0045-67890' }],
    ['accountNo', { accountNo: '0011 0045 67890' }],
    ['accountNo', { accountNo: 'MINHÀN6868' }],
    // Upper case would make other letters of these: I, SS.
    ['accountNo', { accountNo: 'mınhan6868' }],
    ['accountNo', { accountNo: 'STRAß6868' }],
    ['accountNo', { accountNo: '1'.repeat(35) }],
    ['accountNo', { accountNo: '   ' }],
    ['accountNo', { accountNo: 11004567890 }],
    ['accountHolder', { accountHolder: '   ' }],
    ['accountHolder', { accountHolder: 'x'.repeat(256) }],
    ['branch', { branch: 'x'.repeat(256) }],
    ['bankId', { bankId: 'VCB' }],
    ['isDefault', { isDefault: null }],
  ])('refuses a wrong %s', async (field, change) => {
    const { refused } = await read(CreatePartnerBankAccountDto, { ...minimal, ...change });

    expect(refused).toEqual([field]);
  });
});

describe('UpdatePartnerBankAccountDto', () => {
  it('takes any field alone, and clears only the branch with null', async () => {
    const cleared = await read(UpdatePartnerBankAccountDto, { branch: null });
    const nulls = await read(UpdatePartnerBankAccountDto, {
      accountHolder: null,
      isDefault: null,
      isActive: null,
    });

    expect(cleared.refused).toEqual([]);
    expect(nulls.refused.sort()).toEqual(['accountHolder', 'isActive', 'isDefault']);
  });
});
