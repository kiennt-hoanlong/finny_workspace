import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from '../../modules/auth/dto/register.dto';
import { CreateUserDto } from '../../modules/users/dto/create-user.dto';
import { UpdateUserDto } from '../../modules/users/dto/update-user.dto';

const base = { email: 'user@example.com', name: 'User', otp: '123456' };

const passwordErrors = async (cls: new () => object, password: string): Promise<string[]> => {
  const errors = await validate(plainToInstance(cls, { ...base, password }));
  return errors
    .filter((e) => e.property === 'password')
    .flatMap((e) => Object.values(e.constraints ?? {}));
};

describe.each([
  ['RegisterDto', RegisterDto],
  ['CreateUserDto', CreateUserDto],
  ['UpdateUserDto', UpdateUserDto],
])('password policy on %s', (_name, cls) => {
  it.each(['Passw0rd', 'abcdefg1', '12345678a', 'a'.repeat(71) + '1'])('accepts %s', async (pw) => {
    expect(await passwordErrors(cls, pw)).toEqual([]);
  });

  it('rejects short passwords', async () => {
    expect(await passwordErrors(cls, 'Ab1')).not.toEqual([]);
  });

  it('rejects passwords without a number', async () => {
    expect(await passwordErrors(cls, 'onlyletters')).toContain(
      'password must contain at least one number',
    );
  });

  it('rejects passwords without a letter', async () => {
    expect(await passwordErrors(cls, '123456789')).toContain(
      'password must contain at least one letter',
    );
  });

  it('rejects passwords longer than 72 characters', async () => {
    expect(await passwordErrors(cls, 'a1'.repeat(37))).not.toEqual([]);
  });
});
