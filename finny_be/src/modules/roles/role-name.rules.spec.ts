import { EApiErrorCode, ECompanyRole, MENU_ITEM_NAMES } from '@finny/shared';
import { checkRoleName } from './role-name.rules';

const others = [
  { role: ECompanyRole.Accountant, name: 'Kế toán' },
  { role: ECompanyRole.Hr, name: 'Nhân sự' },
];
const checkCashier = (name: string, current: string | null = 'Thủ quỹ') =>
  checkRoleName({ role: ECompanyRole.Cashier, current, name, others });
const checkAccountant = (name: string, current: string | null) =>
  checkRoleName({
    role: ECompanyRole.Accountant,
    current,
    name,
    others: [{ role: ECompanyRole.Cashier, name: 'Thủ quỹ' }],
  });

describe('checkRoleName (FIN-01 UC 4.11, S1b)', () => {
  it('accepts a new name', () => {
    expect(checkCashier('Thủ quỹ tiền mặt')).toBeNull();
  });

  it('refuses the name of another role, ignoring case and spaces around (E21)', () => {
    expect(checkCashier('  KẾ TOÁN ')).toEqual({
      code: EApiErrorCode.RoleNameTaken,
      mentions: ['Kế toán'],
    });
  });

  it('refuses the name of a menu item, ignoring case (E21)', () => {
    expect(checkCashier('nhân viên')).toEqual({
      code: EApiErrorCode.RoleNameIsMenuName,
      mentions: ['Nhân viên'],
    });
  });

  it('refuses every name of the menus to a role it is not the original name of (R28)', () => {
    MENU_ITEM_NAMES.filter((name) => name !== 'Kế toán').forEach((name) => {
      expect(checkCashier(name)).toEqual({
        code: EApiErrorCode.RoleNameIsMenuName,
        mentions: [name],
      });
    });
  });

  it('always takes the original name back, in any case, though the menu has it (E52, E67)', () => {
    expect(MENU_ITEM_NAMES).toContain('Kế toán');
    expect(checkAccountant('Kế toán', 'Kế toán viên')).toBeNull();
    expect(checkAccountant('KẾ TOÁN', 'Kế toán')).toBeNull();
  });

  it('takes the original name back only while no other role has it', () => {
    expect(
      checkRoleName({
        role: ECompanyRole.Hr,
        current: 'Hành chính',
        name: 'Nhân sự',
        others: [{ role: ECompanyRole.Cashier, name: 'nhân sự' }],
      }),
    ).toEqual({ code: EApiErrorCode.RoleNameTaken, mentions: ['nhân sự'] });
  });

  it('does not check a name that stays as it was (E67, mục 6 dòng 8)', () => {
    expect(checkCashier('Nhân viên', 'Nhân viên')).toBeNull();
  });
});
