import { ELoginNotice } from '@finny/shared';
import { EmployeeStatus } from '@prisma/client';
import { chooseWorkingCompany, INVALID_EMAIL_MARK, readLoginEmail } from './auth.rules';

const mindra = { id: 'c-mindra', code: 'MDR', name: 'Mindra', shortName: null, isActive: true };
const hoanLong = { id: 'c-hl', code: 'HL', name: 'Hoàn Long', shortName: null, isActive: true };

describe('readLoginEmail', () => {
  it('normalises a well-formed email and stores it', () => {
    expect(readLoginEmail('  QC@Mindra.vn ')).toEqual({
      normalized: 'qc@mindra.vn',
      isValid: true,
      stored: 'qc@mindra.vn',
    });
  });

  it.each([
    ['not an email', 'abc'],
    ['markup', '<script>alert(1)</script>@x.vn'],
    ['255 characters', `${'a'.repeat(243)}@example.com`],
  ])('stores the mark instead of %s', (_case, typed) => {
    expect(readLoginEmail(typed)).toMatchObject({ isValid: false, stored: INVALID_EMAIL_MARK });
  });

  it('accepts 254 characters', () => {
    // The local part stays within the 64 characters an address allows.
    const email = `${'a'.repeat(60)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(61)}.com`;
    expect(email).toHaveLength(254);
    expect(readLoginEmail(email).isValid).toBe(true);
  });
});

describe('chooseWorkingCompany', () => {
  const choose = (input: Partial<Parameters<typeof chooseWorkingCompany>[0]>) =>
    chooseWorkingCompany({
      employeeStatuses: [],
      companies: [hoanLong, mindra],
      defaultCompany: mindra,
      ...input,
    });

  it('opens the default company when the user still has a role there', () => {
    expect(choose({})).toEqual({ activeCompany: mindra, notice: null });
  });

  it('opens the first company by code when no default is set', () => {
    expect(choose({ defaultCompany: null })).toEqual({ activeCompany: hoanLong, notice: null });
  });

  it('says the default company is inactive', () => {
    expect(
      choose({
        companies: [hoanLong, { ...mindra, isActive: false }],
        defaultCompany: { ...mindra, isActive: false },
      }),
    ).toEqual({
      activeCompany: hoanLong,
      notice: { code: ELoginNotice.DefaultCompanyInactive, defaultCompanyName: 'Mindra' },
    });
  });

  it('says the role at the default company is gone', () => {
    expect(choose({ companies: [hoanLong] })).toEqual({
      activeCompany: hoanLong,
      notice: { code: ELoginNotice.NoRoleAtDefaultCompany, defaultCompanyName: 'Mindra' },
    });
  });

  it('opens the first inactive company by code, to view only, when no active one is left (5b)', () => {
    const inactiveHoanLong = { ...hoanLong, isActive: false };
    const inactiveMindra = { ...mindra, isActive: false };
    expect(
      choose({ companies: [inactiveHoanLong, inactiveMindra], defaultCompany: inactiveMindra }),
    ).toEqual({ activeCompany: inactiveHoanLong, notice: null });
  });

  it('prefers an active company to an inactive one earlier by code (QT-08 b)', () => {
    expect(
      choose({ companies: [{ ...hoanLong, isActive: false }, mindra], defaultCompany: null }),
    ).toEqual({ activeCompany: mindra, notice: null });
  });

  it('opens no company without any role (5b)', () => {
    expect(choose({ companies: [] })).toEqual({
      activeCompany: null,
      notice: { code: ELoginNotice.NoActiveRole, defaultCompanyName: null },
    });
  });

  it('opens no company once every employee record has ended, roles or not', () => {
    expect(
      choose({ employeeStatuses: [EmployeeStatus.RESIGNED, EmployeeStatus.RESIGNED] }),
    ).toEqual({
      activeCompany: null,
      notice: { code: ELoginNotice.Resigned, defaultCompanyName: null },
    });
  });

  it('keeps working while one employee record is active', () => {
    expect(
      choose({ employeeStatuses: [EmployeeStatus.RESIGNED, EmployeeStatus.ACTIVE] }).activeCompany,
    ).toEqual(mindra);
  });
});
