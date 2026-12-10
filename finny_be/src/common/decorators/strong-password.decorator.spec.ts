import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ChangePasswordDto } from '../../modules/auth/dto/change-password.dto';

const base = { currentPassword: 'Curr3nt-password' };

const passwordErrors = async (cls: new () => object, newPassword: string): Promise<string[]> => {
  const errors = await validate(plainToInstance(cls, { ...base, newPassword }));
  return errors
    .filter((e) => e.property === 'newPassword')
    .flatMap((e) => Object.values(e.constraints ?? {}));
};

// Every DTO that sets a password. Nobody sets one for someone else: an account is created with a
// temporary password the system makes up (FIN-01 QT-04).
describe.each([['ChangePasswordDto', ChangePasswordDto]])('password policy on %s', (_name, cls) => {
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

  it('accepts 128 characters and rejects 129 (FIN-01 QT-03 a)', async () => {
    expect(await passwordErrors(cls, 'a1'.repeat(64))).toEqual([]);
    expect(await passwordErrors(cls, `${'a1'.repeat(64)}a`)).not.toEqual([]);
  });
});
