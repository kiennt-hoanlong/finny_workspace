import { EApiErrorCode, EDepartmentStaffIssue } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';

import { describeStaffLeft } from './staff-refusal';

const refusal = (details: unknown[]): ApiError =>
  new ApiError(409, 'refused', {
    code: EApiErrorCode.DepartmentHasStaff,
    mentions: ['Bộ phận QC'],
    details,
  });
const EMPLOYEES = { code: EDepartmentStaffIssue.ActiveEmployees, count: 3 };
const HEAD = { code: EDepartmentStaffIssue.Head };

describe('describeStaffLeft (UC 4.7, 5c)', () => {
  const t = createI18n('vi').getFixedT('vi', 'department');
  const EMPLOYEES_LEFT =
    'Phòng ban Bộ phận QC còn 3 nhân viên đang làm việc. Hãy vào màn hình Nhân viên, chuyển họ sang phòng ban khác trước khi ngừng dùng';
  const HEAD_LEFT =
    'Phòng ban Bộ phận QC còn trưởng phòng. Hãy bỏ trưởng phòng trước khi ngừng dùng';

  it.each([
    ['the employees', [EMPLOYEES], [EMPLOYEES_LEFT]],
    ['the head', [HEAD], [HEAD_LEFT]],
    ['both, the employees first', [EMPLOYEES, HEAD], [EMPLOYEES_LEFT, HEAD_LEFT]],
  ])('names %s', (_case, details, sentences) => {
    expect(describeStaffLeft(refusal(details), t)).toEqual(sentences);
  });

  it('says one employee in English without a plural', () => {
    expect(
      describeStaffLeft(
        refusal([{ ...EMPLOYEES, count: 1 }]),
        createI18n('en').getFixedT('en', 'department'),
      ),
    ).toEqual([
      'Department Bộ phận QC still has 1 working employee. Go to the Employees screen and move them to another department before you stop using it',
    ]);
  });

  it('leaves any other refusal to its own sentence', () => {
    expect(
      describeStaffLeft(
        new ApiError(409, 'refused', { code: EApiErrorCode.DepartmentHasActiveChildren }),
        t,
      ),
    ).toEqual([]);
  });
});
