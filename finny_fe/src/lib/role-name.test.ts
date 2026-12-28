import { ECompanyRole, ROLE_ORIGINAL_NAMES } from '@finny/shared';

import { createI18n } from '@/i18n/create-i18n';

import { formatRoleName, formatRoleText } from './role-name';

const tIn = (locale: 'vi' | 'en') => createI18n(locale).getFixedT(locale, 'common');
const en = tIn('en');
const vi = tIn('vi');

const ENGLISH_NAMES: Record<ECompanyRole, string> = {
  REQUESTER: 'Requester',
  ACCOUNTANT: 'Accountant',
  CHIEF_ACCOUNTANT: 'Chief accountant',
  MANAGER: 'Manager',
  CEO: 'CEO',
  COMPANY_ADMIN: 'Administrator',
  REPORT_VIEWER: 'Report viewer',
  CASHIER: 'Cashier',
  HR: 'HR',
};

describe('formatRoleName', () => {
  it.each(Object.values(ECompanyRole))('says the original name of %s in both languages', (role) => {
    const name = ROLE_ORIGINAL_NAMES[role];

    expect(formatRoleName(role, name, en)).toBe(ENGLISH_NAMES[role]);
    expect(formatRoleName(role, name, vi)).toBe(name);
  });

  it('keeps the name an administrator gave the role, though it is the original one of another', () => {
    expect(formatRoleName(ECompanyRole.Accountant, 'Kế toán viên', en)).toBe('Kế toán viên');
    expect(formatRoleName(ECompanyRole.Manager, 'Thủ quỹ', en)).toBe('Thủ quỹ');
  });
});

describe('formatRoleText', () => {
  it('says an original name in the language of the app', () => {
    expect(formatRoleText('Kế toán trưởng', en)).toBe('Chief accountant');
    expect(formatRoleText('Kế toán trưởng', vi)).toBe('Kế toán trưởng');
  });

  it('keeps the new name of a renamed role and says the original one after it (QT-24 d)', () => {
    expect(formatRoleText('Kế toán viên (Kế toán)', en)).toBe('Kế toán viên (Accountant)');
    expect(formatRoleText('Kế toán viên (Kế toán)', vi)).toBe('Kế toán viên (Kế toán)');
  });

  it.each(['Kế toán viên', 'Kế toán (miền Bắc)', ''])('leaves "%s" as it is', (text) => {
    expect(formatRoleText(text, en)).toBe(text);
  });
});
