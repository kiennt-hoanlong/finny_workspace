import { EEmployeeStatus } from '@finny/shared';
import {
  checkPriorLeaverFields,
  IPriorLeaverFieldsInput,
  isResignedPriorLeaver,
} from './prior-leaver.rules';

const TODAY = '2026-12-25';

const valid: IPriorLeaverFieldsInput = {
  code: 'NV0019',
  fullName: 'Nguyễn Văn A',
  departmentId: 'dep-1',
  citizenId: null,
  personalTaxCode: null,
  socialInsuranceNo: null,
  hireDate: null,
  resignationDate: '2026-11-30',
};

const check = (overrides: Partial<IPriorLeaverFieldsInput> = {}): string[] =>
  checkPriorLeaverFields({ ...valid, ...overrides }, TODAY).map(
    ({ field, code }) => `${field}:${code}`,
  );

describe('checkPriorLeaverFields (UC 4.8, luồng QT-43.8 bước 2)', () => {
  it('takes the four required fields without any personal number (H53, H54)', () => {
    expect(check()).toEqual([]);
  });

  it('reports the four missing fields at once, not the citizen id (R41, R42)', () => {
    expect(
      check({ code: '', fullName: '  ', departmentId: '', resignationDate: null }).sort(),
    ).toEqual([
      'code:FIELD_REQUIRED',
      'departmentId:FIELD_REQUIRED',
      'fullName:FIELD_REQUIRED',
      'resignationDate:FIELD_REQUIRED',
    ]);
  });

  it.each([
    ['2000-01-01', []],
    ['2016-11-30', []],
    ['2026-12-31', []],
    ['1999-12-31', ['resignationDate:EMPLOYEE_DATE_YEAR_INVALID']],
    ['2027-01-01', ['resignationDate:PRIOR_LEAVER_DATE_TOO_LATE']],
    ['2029-06-15', ['resignationDate:PRIOR_LEAVER_DATE_TOO_LATE']],
  ])(
    'answers the last working day %s with %j (E36, E37, R38 to R40)',
    (resignationDate, errors) => {
      expect(check({ resignationDate })).toEqual(errors);
    },
  );

  it('checks the year of the hire date (R40)', () => {
    expect(check({ hireDate: '1999-12-31' })).toEqual(['hireDate:EMPLOYEE_DATE_YEAR_INVALID']);
  });

  it.each([
    ['2026-11-29', []],
    ['2026-11-30', []],
    ['2026-12-01', ['resignationDate:RESIGNATION_BEFORE_HIRE']],
  ])(
    'answers a hire date of %s for a last working day of 2026-11-30 with %j (R57, N1a)',
    (hireDate, errors) => {
      expect(check({ hireDate, resignationDate: '2026-11-30' })).toEqual(errors);
    },
  );

  it('says only 5l for a last working day too late and before the hire date (R58, issue 127)', () => {
    expect(check({ hireDate: '2027-02-05', resignationDate: '2027-01-15' })).toEqual([
      'resignationDate:PRIOR_LEAVER_DATE_TOO_LATE',
    ]);
  });

  it('does not compare a date already refused (R57)', () => {
    expect(check({ hireDate: '1999-12-31', resignationDate: '1999-11-30' }).sort()).toEqual([
      'hireDate:EMPLOYEE_DATE_YEAR_INVALID',
      'resignationDate:EMPLOYEE_DATE_YEAR_INVALID',
    ]);
  });

  it('checks the format of a personal number that is filled in (R45)', () => {
    expect(
      check({
        citizenId: '00119001234',
        personalTaxCode: '81234567890',
        socialInsuranceNo: '012345678',
      }),
    ).toEqual([
      'citizenId:CITIZEN_ID_INVALID',
      'personalTaxCode:PERSONAL_TAX_CODE_INVALID',
      'socialInsuranceNo:SOCIAL_INSURANCE_NO_INVALID',
    ]);
  });

  it.each(['NV0019', 'nv-19', 'NV_19.a'])('takes the code %s (5b, mục 6 dòng 22 c)', (code) => {
    expect(check({ code })).toEqual([]);
  });

  it.each(['NV 0020', 'NVĐ20', 'NV/20', 'NV20😀'])('refuses the code %s (R55)', (code) => {
    expect(check({ code })).toEqual(['code:EMPLOYEE_CODE_INVALID']);
  });
});

describe('isResignedPriorLeaver (QT-43.8 d, g)', () => {
  const { Active, Resigned } = EEmployeeStatus;

  it.each([
    [true, Resigned, true],
    [true, Active, false],
    [false, Resigned, false],
    [false, Active, false],
  ])('a record marked %s and %s is exempt: %s', (isPriorLeaver, status, expected) => {
    expect(isResignedPriorLeaver({ isPriorLeaver, status })).toBe(expected);
  });
});
