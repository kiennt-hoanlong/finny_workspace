import { employeeDetailFixture } from '@/test-utils';

import { composeRehireFormSchema, employeeDetailSchema, resignationFormSchema } from './schemas';

const DATE_INVALID = 'common:validation.dateInvalid';

const problemsOf = (result: {
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}): string[] =>
  result.error?.issues.map(({ path, message }) => `${path.join('.')}: ${message}`) ?? [];

describe('the forms of a resignation and of a return (US-09)', () => {
  const rehire = { date: '31/06/2027', isResignationMistaken: false, citizenId: '' };

  it('tells everything the browser can see wrong beside a date that does not exist', () => {
    expect(problemsOf(composeRehireFormSchema(true).safeParse(rehire))).toEqual([
      `date: ${DATE_INVALID}`,
      'citizenId: error.FIELD_REQUIRED',
    ]);
    expect(
      problemsOf(composeRehireFormSchema(true).safeParse({ ...rehire, citizenId: '123' })),
    ).toEqual([`date: ${DATE_INVALID}`, 'citizenId: error.CITIZEN_ID_INVALID']);
    expect(problemsOf(composeRehireFormSchema(false).safeParse(rehire))).toEqual([
      `date: ${DATE_INVALID}`,
    ]);
    expect(problemsOf(resignationFormSchema.safeParse({ date: '31/0' }))).toEqual([
      `date: ${DATE_INVALID}`,
    ]);
  });

  it('leaves every other answer to the backend', () => {
    expect(composeRehireFormSchema(true).parse({ ...rehire, date: '' })).toEqual({
      date: null,
      isResignationMistaken: false,
      citizenId: null,
    });
    expect(resignationFormSchema.parse({ date: '' })).toEqual({ date: '' });
  });
});

it('reads a record of the backend release before this one, which sends no phone number (H89)', () => {
  const user = { id: 'u-qc', email: 'qc@mindra.vn' };

  expect(employeeDetailSchema.parse({ ...employeeDetailFixture, user }).user).toEqual({
    ...user,
    phone: null,
    isLocked: false,
  });
});
