import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginDto } from '../../modules/auth/dto/login.dto';
import { RegisterDto } from '../../modules/auth/dto/register.dto';
import { RequestOtpDto } from '../../modules/auth/dto/request-otp.dto';
import { CreateUserDto } from '../../modules/users/dto/create-user.dto';

/** What the ValidationPipe makes of `email` on a body: the value a service gets, and its errors. */
const read = async (
  cls: new () => { email: string },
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

// Every DTO that takes an address: a service must never see one in another form than the stored one.
describe.each([
  ['LoginDto', LoginDto],
  ['RegisterDto', RegisterDto],
  ['RequestOtpDto', RequestOtpDto],
  ['CreateUserDto', CreateUserDto],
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
