import { EMAIL_MAX_LENGTH, PARTNER_EMAIL_MAX_LENGTH } from '@finny/shared';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePartnerDto } from '../../modules/partners/dto/create-partner.dto';
import { CreateUserDto } from '../../modules/users/dto/create-user.dto';
import { UpdateUserDto } from '../../modules/users/dto/update-user.dto';

/** What the ValidationPipe makes of `email` on a body: the value a service gets, and its errors. */
const read = async (
  cls: new () => { email?: string | null },
  email: unknown,
): Promise<{ email: unknown; errors: string[] }> => {
  const dto = plainToInstance(cls, { email });
  const errors = await validate(dto);
  return {
    email: dto.email,
    errors: errors
      .filter((error) => error.property === 'email')
      .flatMap((error) => Object.values(error.constraints ?? {})),
  };
};

const DOMAIN = '@congty.vn';

/** An address of `length` characters, all but `DOMAIN` before the "@". */
const addressOf = (length: number): string => `${'k'.repeat(length - DOMAIN.length)}${DOMAIN}`;

// Every DTO that takes an address: a service must never see one in another form than the stored one.
describe.each([
  ['CreateUserDto', CreateUserDto],
  ['UpdateUserDto', UpdateUserDto],
])('email on %s', (_name, cls) => {
  it('arrives trimmed and in lower case, and passes', async () => {
    await expect(read(cls, '  Ada@Example.COM ')).resolves.toEqual({
      email: 'ada@example.com',
      errors: [],
    });
  });

  it.each([
    ['a number', 42],
    ['null', null],
    ['a missing value', undefined],
  ])('rejects %s instead of failing on it', async (_case, value) => {
    expect((await read(cls, value)).errors).toEqual(['email must be an email']);
  });

  it.each(['ada', 'ada@', '@example.com', 'ada lovelace@example.com'])(
    'rejects the malformed address "%s"',
    async (value) => {
      expect((await read(cls, value)).errors).toEqual(['email must be an email']);
    },
  );
});

describe('the longest address', () => {
  it.each([
    ['64 characters before the "@"', addressOf(64 + DOMAIN.length), []],
    ['65 characters before the "@"', addressOf(65 + DOMAIN.length), ['email must be an email']],
    [`${EMAIL_MAX_LENGTH + 1} in all`, addressOf(EMAIL_MAX_LENGTH + 1), ['email must be an email']],
  ])('of an account keeps to the limits of mail: %s', async (_case, email, errors) => {
    expect((await read(CreateUserDto, email)).errors).toEqual(errors);
  });

  // FIN-03 table 4.2, field 12.
  it.each([
    ['65 characters before the "@"', addressOf(65 + DOMAIN.length), []],
    ['255 in all', addressOf(255), []],
    ['256 in all', addressOf(256), ['email must be shorter than or equal to 255 characters']],
    ['no "@"', 'k'.repeat(200), ['email must be an email']],
  ])('of a partner is the limit named: %s', async (_case, email, errors) => {
    expect(PARTNER_EMAIL_MAX_LENGTH).toBe(255);
    expect((await read(CreatePartnerDto, email)).errors).toEqual(errors);
  });

  it('takes a blank address of a partner as none', async () => {
    await expect(read(CreatePartnerDto, '  ')).resolves.toEqual({ email: null, errors: [] });
  });
});
