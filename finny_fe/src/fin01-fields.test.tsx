import {
  BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  COMPANY_ADDRESS_MAX_LENGTH,
  COMPANY_CODE_MAX_LENGTH,
  COMPANY_NAME_MAX_LENGTH,
  COMPANY_SHORT_NAME_MAX_LENGTH,
  DEPARTMENT_CODE_MAX_LENGTH,
  DEPARTMENT_NAME_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  EMPLOYEE_CODE_MAX_LENGTH,
  EMPLOYEE_JOB_TITLE_MAX_LENGTH,
  EMPLOYEE_NAME_MAX_LENGTH,
  LOGIN_PASSWORD_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PAYROLL_REQUEST_REASON_MAX_LENGTH,
  PHONE_MAX_LENGTH,
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_NAME_MAX_LENGTH,
  USER_NAME_MAX_LENGTH,
} from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  answerReads,
  FIN01_CELLS,
  FIN01_FORMS,
  myProfileFixture,
  renderFin02App,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from './router';

/** A form of FIN-01, a box of it as its sentence calls it, and its limit. */
const FIELDS: [form: string, name: string, max: number, character?: string][] = [
  ['Thêm người dùng', 'Email', EMAIL_MAX_LENGTH],
  ['Thêm người dùng', 'Họ và tên', USER_NAME_MAX_LENGTH],
  ['Thêm người dùng', 'Số điện thoại', PHONE_MAX_LENGTH, '9'],
  ['Sửa người dùng', 'Họ và tên', USER_NAME_MAX_LENGTH],
  ['Thêm pháp nhân', 'Mã pháp nhân', COMPANY_CODE_MAX_LENGTH],
  ['Thêm pháp nhân', 'Tên viết tắt', COMPANY_SHORT_NAME_MAX_LENGTH],
  ['Thêm pháp nhân', 'Tên', COMPANY_NAME_MAX_LENGTH],
  ['Thêm pháp nhân', 'Địa chỉ', COMPANY_ADDRESS_MAX_LENGTH],
  ['Sửa pháp nhân', 'Tên', COMPANY_NAME_MAX_LENGTH],
  ['Thêm phòng ban', 'Mã phòng ban', DEPARTMENT_CODE_MAX_LENGTH],
  ['Thêm phòng ban', 'Tên phòng ban', DEPARTMENT_NAME_MAX_LENGTH],
  ['Thêm nhân viên', 'Mã nhân viên', EMPLOYEE_CODE_MAX_LENGTH],
  ['Thêm nhân viên', 'Họ và tên', EMPLOYEE_NAME_MAX_LENGTH],
  ['Thêm nhân viên', 'Chức danh', EMPLOYEE_JOB_TITLE_MAX_LENGTH],
  ['Sửa vai trò', 'Tên vai trò', ROLE_NAME_MAX_LENGTH],
  ['Sửa vai trò', 'Mô tả', ROLE_DESCRIPTION_MAX_LENGTH],
  ['Đề nghị đổi tài khoản nhận lương', 'Lý do', PAYROLL_REQUEST_REASON_MAX_LENGTH],
  ['Đề nghị đổi tài khoản nhận lương', 'Tên chủ tài khoản', BANK_ACCOUNT_HOLDER_MAX_LENGTH],
  ['Đổi mật khẩu', 'Mật khẩu hiện tại', LOGIN_PASSWORD_MAX_LENGTH],
  ['Đổi mật khẩu', 'Mật khẩu mới', PASSWORD_MAX_LENGTH],
];

const composeNote = (name: string, max: number): string =>
  `${name} tối đa ${max} ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại`;

beforeEach(() => {
  stubModalDialogs();
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('every box of FIN-01 with a limit (mục 6 dòng 8, MSG-CHUNG-20; TASK-1571)', () => {
  it.each(FIELDS)(
    'US-10 H07 "%s": a long paste into "%s" is cut to %i, and said under the box',
    async (formName, name, max, character = 'A') => {
      const row = FIN01_FORMS.find((form) => form.name === formName);
      if (!row) throw new Error(`No form ${formName}`);
      answerReads({ '/me/profile': myProfileFixture });
      row.serve?.();
      renderFin02App({ routes, route: row.route, permissions: row.permissions ?? FIN01_CELLS });
      await row.open();
      const dialog = await screen.findByRole('dialog');
      const box = await within(dialog).findByLabelText<HTMLInputElement>(name);

      await userEvent.clear(box);
      await userEvent.click(box);
      await userEvent.paste(character.repeat(max + 10));

      const note = await within(dialog).findByText(composeNote(name, max));
      expect(box).toHaveValue(character.repeat(max));
      expect(box.getAttribute('aria-describedby')?.split(' ')).toContain(note.id);
    },
  );
});
