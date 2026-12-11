import { EApiErrorCode, ECompanyRole } from '@finny/shared';
import { checkRoleName } from './role-name.rules';

const others = [
  { role: ECompanyRole.Accountant, name: 'Kế toán' },
  { role: ECompanyRole.Hr, name: 'Nhân sự' },
];

describe('checkRoleName (FIN-01 UC 4.11, S1b)', () => {
  it('accepts a new name', () => {
    expect(checkRoleName('Thủ quỹ tiền mặt', others)).toBeNull();
  });

  it('refuses the name of another role, ignoring case and spaces around (E21)', () => {
    expect(checkRoleName('  KẾ TOÁN ', others)).toEqual({
      code: EApiErrorCode.RoleNameTaken,
      mentions: ['Kế toán'],
    });
  });

  it('refuses the name of a menu item, ignoring case (E21)', () => {
    expect(checkRoleName('nhân viên', others)).toEqual({
      code: EApiErrorCode.RoleNameIsMenuName,
      mentions: ['Nhân viên'],
    });
  });
});
