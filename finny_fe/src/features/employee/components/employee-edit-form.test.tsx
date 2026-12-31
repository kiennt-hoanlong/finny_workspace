import { useState } from 'react';

import { EApiErrorCode, EEmployeePersonalField } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  employeeDetailFixture,
  employeeFormOptionsFixture,
  renderWithProviders,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { EmployeeFormDialog } from './employee-form-dialog';

import type { IApiFieldError, IEmployeeDetail, IEmployeeFormOptions } from '@finny/shared';

import type { TLocale } from '@/i18n';

const FULL_CITIZEN_ID = '001190012345';
const { id, code, fullName } = employeeDetailFixture;

const renderDialog = async ({
  employee,
  options = employeeFormOptionsFixture,
  locale = 'vi',
}: {
  employee?: IEmployeeDetail;
  options?: IEmployeeFormOptions;
  locale?: TLocale;
} = {}) => {
  const revealed: unknown[] = [];
  server.use(
    http.get('*/api/backend/employees/form-options', () => HttpResponse.json(options)),
    http.post(`*/api/backend/employees/${id}/reveal`, async ({ request }) => {
      revealed.push(await request.json());
      return HttpResponse.json({
        field: EEmployeePersonalField.CitizenId,
        value: FULL_CITIZEN_ID,
      });
    }),
  );
  renderWithProviders(
    <EmployeeFormDialog
      companyName="Mindra"
      employee={employee}
      onClose={vi.fn()}
      onSaved={vi.fn()}
    />,
    { locale },
  );
  await screen.findByLabelText(locale === 'vi' ? 'Mã nhân viên' : 'Employee code');
  return { revealed };
};

/** The form behind a button that opens it, as on the record page. */
const EditButton = () => {
  const [isOpen, setIsOpen] = useState(true);
  return isOpen ? (
    <EmployeeFormDialog
      companyName="Mindra"
      employee={employeeDetailFixture}
      onClose={() => setIsOpen(false)}
      onSaved={vi.fn()}
    />
  ) : (
    <button onClick={() => setIsOpen(true)} type="button">
      open
    </button>
  );
};

const renderBehindButton = async () => {
  server.use(
    http.get('*/api/backend/employees/form-options', () =>
      HttpResponse.json(employeeFormOptionsFixture),
    ),
    http.post(`*/api/backend/employees/${id}/reveal`, () =>
      HttpResponse.json({ field: EEmployeePersonalField.PersonalTaxCode, value: '8123454271' }),
    ),
  );
  renderWithProviders(<EditButton />, { locale: 'vi' });
  await screen.findByLabelText('Mã nhân viên');
};

const answerSaves = (refused?: IApiFieldError[]) => {
  const bodies: unknown[] = [];
  const answer = async ({ request }: { request: Request }) => {
    bodies.push(await request.json());
    return refused
      ? HttpResponse.json(
          { code: EApiErrorCode.FieldsRejected, fieldErrors: refused },
          { status: 400 },
        )
      : HttpResponse.json(employeeDetailFixture);
  };
  server.use(
    http.post('*/api/backend/employees', answer),
    http.patch(`*/api/backend/employees/${id}`, answer),
  );
  return bodies;
};

const save = async () => userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
const paste = async (box: HTMLElement, text: string) => {
  await userEvent.click(box);
  await userEvent.paste(text);
};
const optionsOf = async (label: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: label }));
  return (await screen.findAllByRole('option')).map(({ textContent }) => textContent);
};
/** The box of a field with the buttons beside it. */
const fieldOf = (label: string) => {
  const box = screen.getByLabelText(label);
  const field = box.closest<HTMLElement>('[role="group"]');
  if (!field) throw new Error(`"${label}" stands in no field`);
  return { box, within: within(field) };
};
const press = async (label: string, button: string) =>
  userEvent.click(fieldOf(label).within.getByRole('button', { name: button }));

describe('the edit form of a record (TASK-1461 to 1467)', () => {
  beforeAll(stubModalDialogs);

  it('takes a new code and sends it (H103)', async () => {
    const bodies = answerSaves();
    await renderDialog({ employee: employeeDetailFixture });
    const box = screen.getByLabelText('Mã nhân viên');
    await userEvent.clear(box);
    await userEvent.type(box, 'NV 9đ9');
    expect(box).toHaveValue('NV99');

    await save();

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ code: 'NV99' });
  });

  it('names the code and the company when the code is taken (R101)', async () => {
    answerSaves([{ field: 'code', code: 'EMPLOYEE_CODE_TAKEN', mentions: ['NV99', 'Mindra'] }]);
    await renderDialog({ employee: employeeDetailFixture });
    await save();

    expect(
      await screen.findByText('Mã nhân viên NV99 đã có ở Mindra. Hãy nhập mã nhân viên khác'),
    ).toBeInTheDocument();
  });

  it('sends no code that was not changed (E101)', async () => {
    const bodies = answerSaves();
    await renderDialog({ employee: employeeDetailFixture });
    await save();

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).not.toHaveProperty('code');
  });

  it('does not offer the record as its own manager (H102)', async () => {
    const [manager] = employeeFormOptionsFixture.managers;
    await renderDialog({
      employee: employeeDetailFixture,
      options: {
        ...employeeFormOptionsFixture,
        managers: [...employeeFormOptionsFixture.managers, { id, code, name: fullName }],
      },
    });

    expect(await optionsOf('Quản lý trực tiếp')).toEqual([
      'Không có',
      `${manager?.code} ${manager?.name}`,
    ]);
  });

  it('keeps offering the account of the record itself, which the backend leaves out (E100)', async () => {
    const free = { id: 'u-free', name: 'Hồ Văn Nam', email: 'nam@mindra.vn' };
    const bodies = answerSaves();
    await renderDialog({
      employee: employeeDetailFixture,
      options: { ...employeeFormOptionsFixture, users: [free] },
    });
    const own = `${fullName} · qc@mindra.vn`;
    expect(screen.getByRole('combobox', { name: 'Tài khoản người dùng' })).toHaveTextContent(own);
    expect(await optionsOf('Tài khoản người dùng')).toEqual([
      'Không nối tài khoản',
      own,
      'Hồ Văn Nam · nam@mindra.vn',
    ]);

    await userEvent.click(screen.getByRole('option', { name: /Hồ Văn Nam/ }));
    expect(screen.getByLabelText('Họ và tên')).toHaveValue('Hồ Văn Nam');
    await optionsOf('Tài khoản người dùng');
    await userEvent.click(screen.getByRole('option', { name: own }));
    expect(screen.getByLabelText('Họ và tên')).toHaveValue(fullName);
    await save();

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ userId: 'u-qc' });
  });

  it.each([
    ['vi', 'Đổi phòng ban có hiệu lực từ lúc lưu. Hãy lưu đúng ngày nhân viên chuyển'],
    ['en', /^A change of department takes effect/],
  ] as const)('tells when a change of department takes effect (H106, %s)', async (locale, note) => {
    await renderDialog({ employee: employeeDetailFixture, locale });

    expect(screen.getByText(note)).toBeInTheDocument();
  });

  it('names the last working day a hire date comes after (R107, 5m)', async () => {
    answerSaves([{ field: 'hireDate', code: 'HIRE_AFTER_RESIGNATION', mentions: ['2026-11-30'] }]);
    await renderDialog({
      employee: { ...employeeDetailFixture, resignationDate: '2026-11-30' },
    });
    await save();

    expect(
      await screen.findByText(
        'Ngày vào làm sau ngày nghỉ việc 30/11/2026. Hãy nhập lại ngày vào làm',
      ),
    ).toBeInTheDocument();
  });

  describe('the personal numbers (QT-21a)', () => {
    const LABELS = ['Số CCCD', 'Mã số thuế cá nhân', 'Số sổ BHXH'];

    it('shows them masked, not to be typed over, and asks for none in full (H105)', async () => {
      const { revealed } = await renderDialog({ employee: employeeDetailFixture });

      expect(LABELS.map((label) => (fieldOf(label).box as HTMLInputElement).value)).toEqual([
        '********2345',
        '******4271',
        '******0358',
      ]);
      LABELS.forEach((label) => {
        const field = fieldOf(label);
        expect(field.box).toHaveAttribute('readonly');
        expect(field.within.getByRole('button', { name: 'Hiện' })).toBeInTheDocument();
        expect(field.within.getByRole('button', { name: 'Nhập lại' })).toBeInTheDocument();
        expect(field.within.queryByRole('button', { name: 'Ẩn' })).not.toBeInTheDocument();
      });
      expect(revealed).toEqual([]);
    });

    it('shows one in full until "Ẩn", each "Hiện" asking the backend (H107)', async () => {
      const { revealed } = await renderDialog({ employee: employeeDetailFixture });

      await press('Số CCCD', 'Hiện');
      await waitFor(() => expect(fieldOf('Số CCCD').box).toHaveValue(FULL_CITIZEN_ID));
      expect(fieldOf('Số sổ BHXH').box).toHaveValue('******0358');

      await press('Số CCCD', 'Ẩn');
      expect(fieldOf('Số CCCD').box).toHaveValue('********2345');

      await press('Số CCCD', 'Hiện');
      await waitFor(() => expect(revealed).toHaveLength(2));
      expect(revealed[0]).toEqual({ field: 'citizenId' });
    });

    it('sends the number typed again, seen in full and without "Ẩn" (H108)', async () => {
      const bodies = answerSaves();
      await renderDialog({ employee: employeeDetailFixture });

      await press('Số CCCD', 'Nhập lại');
      const { box, within: field } = fieldOf('Số CCCD');
      expect(box).toHaveValue('');
      expect(box).toHaveFocus();
      expect(field.queryByRole('button')).not.toBeInTheDocument();
      await userEvent.type(box, '079190067890');
      expect(box).toHaveValue('079190067890');
      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ citizenId: '079190067890' });
      expect(bodies[0]).not.toHaveProperty('personalTaxCode');
      expect(bodies[0]).not.toHaveProperty('socialInsuranceNo');
    });

    it('keeps the stored number when "Nhập lại" is left empty (E104)', async () => {
      const bodies = answerSaves();
      await renderDialog({ employee: employeeDetailFixture });

      await press('Số CCCD', 'Nhập lại');
      expect(screen.getByText('Để trống thì giữ số đang lưu')).toBeInTheDocument();
      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).not.toHaveProperty('citizenId');
    });

    it('is masked again once "Hủy" was pressed, or the form left (E114, QT-21a i j)', async () => {
      await renderBehindButton();
      await press('Số CCCD', 'Nhập lại');
      await userEvent.type(fieldOf('Số CCCD').box, '079');
      await press('Mã số thuế cá nhân', 'Hiện');
      await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
      expect(screen.queryByLabelText('Số CCCD')).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'open' }));
      await screen.findByLabelText('Mã nhân viên');
      expect(fieldOf('Số CCCD').box).toHaveValue('********2345');
      expect(fieldOf('Mã số thuế cá nhân').box).toHaveValue('******4271');
    });

    it('gives an empty box to a number the record does not have (E105)', async () => {
      await renderDialog({ employee: { ...employeeDetailFixture, personalTaxCode: null } });

      const { box, within: field } = fieldOf('Mã số thuế cá nhân');
      expect(box).not.toHaveAttribute('readonly');
      expect(field.queryByRole('button')).not.toBeInTheDocument();
    });

    it('offers no "Hiện" to whoever may not reveal (R105)', async () => {
      const { actions } = employeeDetailFixture;
      await renderDialog({
        employee: { ...employeeDetailFixture, actions: { ...actions, canReveal: false } },
      });

      expect(screen.queryByRole('button', { name: 'Hiện' })).not.toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: 'Nhập lại' })).toHaveLength(3);
    });

    it('stays masked and says so when "Hiện" fails (R106)', async () => {
      await renderDialog({ employee: employeeDetailFixture });
      server.use(
        http.post(`*/api/backend/employees/${id}/reveal`, () =>
          HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
        ),
      );

      await press('Số CCCD', 'Hiện');

      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(fieldOf('Số CCCD').box).toHaveValue('********2345');
    });
  });
});

describe('the text boxes of the record form (TASK-1466)', () => {
  beforeAll(stubModalDialogs);

  it.each([
    ['Chức danh', 100],
    ['Họ và tên', 200],
    ['Mã nhân viên', 30],
  ])('cuts a paste too long in "%s" and says so (E106, MSG-CHUNG-20)', async (label, max) => {
    await renderDialog();
    const box = screen.getByLabelText(label);

    await paste(box, 'a'.repeat(max + 1));

    expect(box).toHaveValue('a'.repeat(max));
    expect(
      await screen.findByText(
        `${label} tối đa ${max} ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại`,
      ),
    ).toBeInTheDocument();
  });

  it('says nothing of a paste of exactly the limit (E106)', async () => {
    await renderDialog();
    await paste(screen.getByLabelText('Chức danh'), 'a'.repeat(100));
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });

    expect(screen.queryByText(/phần thừa đã bị cắt/)).not.toBeInTheDocument();
  });

  it.each(['Số CCCD', 'Mã số thuế cá nhân', 'Số sổ BHXH'])(
    'takes digits only in "%s", typed or pasted (R104, mục 6 dòng 22 c)',
    async (label) => {
      await renderDialog();
      const box = screen.getByLabelText(label);
      await userEvent.type(box, '0a1b-2 ');
      expect(box).toHaveValue('012');
      await userEvent.clear(box);
      await paste(box, '001 190-012abc');
      expect(box).toHaveValue('001190012');
    },
  );

  it('loses no digit of a long paste to its spaces (R104)', async () => {
    await renderDialog();
    const box = screen.getByLabelText('Mã số thuế cá nhân');

    await paste(box, '0 0 1 1 9 0 0 1 2 3 4 5');

    expect(box).toHaveValue('001190012345');
  });

  it('keeps the caret where a letter was refused in the middle (R104)', async () => {
    await renderDialog();
    const box = screen.getByLabelText<HTMLInputElement>('Số CCCD');
    await userEvent.type(box, '0123');
    await userEvent.type(box, 'x9', { initialSelectionStart: 2, initialSelectionEnd: 2 });

    expect(box).toHaveValue('01923');
    expect(box.selectionStart).toBe(3);
  });

  it('says there is no department to choose when the list is empty (R100, Bảng 4.8 dòng 5)', async () => {
    await renderDialog({ options: { ...employeeFormOptionsFixture, departments: [] } });

    expect(
      screen.getByText(
        'Mindra chưa có phòng ban nào đang dùng. Hãy thêm phòng ban ở màn hình Phòng ban trước',
      ),
    ).toBeInTheDocument();
  });
});
