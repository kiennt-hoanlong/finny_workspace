import { EApiErrorCode, EEmployeeStatus } from '@finny/shared';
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

import type { IApiFieldError, IEmployeeDetail } from '@finny/shared';

import type { TLocale } from '@/i18n';

const PRIOR_LEAVER = 'Đã nghỉ trước 01/01/2027';
const priorLeaverFixture: IEmployeeDetail = {
  ...employeeDetailFixture,
  code: 'NV0019',
  user: null,
  status: EEmployeeStatus.Resigned,
  resignationDate: '2026-11-30',
};

const renderDialog = ({
  employee,
  locale = 'vi',
}: { employee?: IEmployeeDetail; locale?: TLocale } = {}) => {
  const onSaved = vi.fn<(saved: IEmployeeDetail) => void>();
  server.use(
    http.get('*/api/backend/employees/form-options', () =>
      HttpResponse.json(employeeFormOptionsFixture),
    ),
  );
  renderWithProviders(
    <EmployeeFormDialog
      companyName="Mindra"
      employee={employee}
      onClose={vi.fn()}
      onSaved={onSaved}
    />,
    { locale },
  );
  return { onSaved };
};

/** Answers each save of a route, and keeps the bodies sent to it. */
const answerSaves = (path: string, refused?: IApiFieldError[]) => {
  const bodies: unknown[] = [];
  const answer = async ({ request }: { request: Request }) => {
    bodies.push(await request.json());
    return refused
      ? HttpResponse.json(
          { code: EApiErrorCode.FieldsRejected, fieldErrors: refused },
          { status: 400 },
        )
      : HttpResponse.json(priorLeaverFixture, { status: 201 });
  };
  server.use(http.post(`*/api/backend${path}`, answer), http.patch(`*/api/backend${path}`, answer));
  return bodies;
};

const refuse = (
  field: string,
  code: IApiFieldError['code'],
  mentions: string[] = [],
): IApiFieldError => ({ field, code, mentions });

const box = async (name = PRIOR_LEAVER) => screen.findByRole('checkbox', { name });
const save = async () => userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
const choose = async (label: string, option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: label }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

describe('EmployeeFormDialog', () => {
  beforeAll(stubModalDialogs);

  describe('for a prior leaver (QT-43.8, TASK-1359)', () => {
    it('swaps the account for the last working day, and back, keeping what was typed (H52)', async () => {
      renderDialog();
      const priorLeaver = await box();
      expect(screen.getByLabelText('Tài khoản người dùng')).toBeInTheDocument();
      expect(screen.queryByLabelText('Ngày nghỉ việc')).not.toBeInTheDocument();
      await userEvent.type(screen.getByLabelText('Mã nhân viên'), 'NV0019');
      await userEvent.type(screen.getByLabelText('Họ và tên'), 'Hoàng Thị Lụa');

      await userEvent.click(priorLeaver);

      expect(screen.queryByLabelText('Tài khoản người dùng')).not.toBeInTheDocument();
      [
        'Mã nhân viên',
        'Họ và tên',
        'Phòng ban',
        'Ngày nghỉ việc',
        'Chức danh',
        'Quản lý trực tiếp',
        'Mã số thuế cá nhân',
        'Số CCCD',
        'Số sổ BHXH',
        'Ngày vào làm',
      ].forEach((label) => expect(screen.getByLabelText(label)).toBeInTheDocument());

      await userEvent.click(priorLeaver);

      expect(screen.getByLabelText('Tài khoản người dùng')).toBeInTheDocument();
      expect(screen.queryByLabelText('Ngày nghỉ việc')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Mã nhân viên')).toHaveValue('NV0019');
      expect(screen.getByLabelText('Họ và tên')).toHaveValue('Hoàng Thị Lụa');
    });

    it('sends the four required fields to the route of prior leavers (H53)', async () => {
      const bodies = answerSaves('/employees/prior-leavers');
      const { onSaved } = renderDialog();
      await userEvent.click(await box());
      await userEvent.type(screen.getByLabelText('Mã nhân viên'), 'NV0019');
      await userEvent.type(screen.getByLabelText('Họ và tên'), 'Hoàng Thị Lụa');
      await choose('Phòng ban', 'QC · Bộ phận QC');
      await userEvent.type(screen.getByLabelText('Ngày nghỉ việc'), '30/11/2026');
      await save();

      await waitFor(() => expect(onSaved).toHaveBeenCalled());
      expect(bodies).toEqual([
        {
          code: 'NV0019',
          fullName: 'Hoàng Thị Lụa',
          departmentId: 'dep-qc',
          jobTitle: null,
          managerId: null,
          citizenId: null,
          personalTaxCode: null,
          socialInsuranceNo: null,
          hireDate: null,
          resignationDate: '2026-11-30',
        },
      ]);
    });

    it('drops an account chosen before the box was ticked; the name can be typed again (E52)', async () => {
      const bodies = answerSaves('/employees/prior-leavers');
      renderDialog();
      const priorLeaver = await box();
      await choose('Tài khoản người dùng', 'Đặng Thu Trang · qc@mindra.vn');
      expect(screen.getByLabelText('Họ và tên')).toHaveAttribute('readonly');

      await userEvent.click(priorLeaver);
      const name = screen.getByLabelText('Họ và tên');
      expect(name).not.toHaveAttribute('readonly');
      await userEvent.type(name, ' A');
      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ fullName: 'Đặng Thu Trang A' });
      expect(bodies[0]).not.toHaveProperty('userId');

      await userEvent.click(priorLeaver);
      expect(screen.getByLabelText('Tài khoản người dùng')).toHaveTextContent(
        'Không nối tài khoản',
      );
    });

    it('marks each of the four missing fields with its sentence, not the citizen id (R41, 5a)', async () => {
      answerSaves(
        '/employees/prior-leavers',
        ['code', 'fullName', 'departmentId', 'resignationDate'].map((field) =>
          refuse(field, EApiErrorCode.FieldRequired),
        ),
      );
      renderDialog();
      await userEvent.click(await box());
      await save();

      await screen.findByText('Chưa nhập Họ và tên. Hãy nhập Họ và tên');
      [
        ['Mã nhân viên', 'Chưa nhập Mã nhân viên. Hãy nhập Mã nhân viên'],
        ['Phòng ban', 'Chưa nhập Phòng ban. Hãy nhập Phòng ban'],
        ['Ngày nghỉ việc', 'Chưa nhập Ngày nghỉ việc. Hãy nhập Ngày nghỉ việc'],
      ].forEach(([label = '', sentence = '']) => {
        expect(screen.getByText(sentence)).toBeInTheDocument();
        expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true');
      });
      expect(screen.getByLabelText('Số CCCD')).not.toHaveAttribute('aria-invalid');
    });

    it('shows the taken code and the late day at once (R38, R43, R54)', async () => {
      answerSaves('/employees/prior-leavers', [
        refuse('code', EApiErrorCode.EmployeeCodeTaken, ['NV0019', 'Mindra']),
        refuse('resignationDate', EApiErrorCode.PriorLeaverDateTooLate),
      ]);
      renderDialog();
      await userEvent.click(await box());
      await save();

      expect(
        await screen.findByText('Mã nhân viên NV0019 đã có ở Mindra. Hãy nhập mã nhân viên khác'),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Chỉ thêm hồ sơ đã nghỉ việc cho người nghỉ trước 01/01/2027. Hãy thêm như hồ sơ thường rồi ghi nhận nghỉ việc',
        ),
      ).toBeInTheDocument();
    });

    it('names each date whose year is out of range (R40, 5k)', async () => {
      answerSaves('/employees/prior-leavers', [
        refuse('hireDate', EApiErrorCode.EmployeeDateYearInvalid),
        refuse('resignationDate', EApiErrorCode.EmployeeDateYearInvalid),
      ]);
      renderDialog();
      await userEvent.click(await box());
      await save();

      expect(
        await screen.findByText('Ngày vào làm có năm không hợp lý. Hãy kiểm tra lại năm'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Ngày nghỉ việc có năm không hợp lý. Hãy kiểm tra lại năm'),
      ).toBeInTheDocument();
    });

    it('does not take a character no code has as it is typed (E56)', async () => {
      renderDialog();
      await userEvent.click(await box());
      const code = screen.getByLabelText('Mã nhân viên');

      await userEvent.type(code, 'NV 0đ0/20-a_b.c');

      expect(code).toHaveValue('NV0020-a_b.c');
    });

    it.each([
      [
        'pasted',
        async (code: HTMLElement) => {
          await userEvent.click(code);
          await userEvent.paste('NV 0020');
        },
        true,
      ],
      [
        'typed before the box was ticked',
        async (code: HTMLElement) => userEvent.type(code, 'NV 0020'),
        false,
      ],
    ])(
      'keeps a wrong code %s and says so on "Lưu" (R55, E57)',
      async (_how, enter, isTickedFirst) => {
        const bodies = answerSaves('/employees/prior-leavers', [
          refuse('code', EApiErrorCode.EmployeeCodeInvalid),
        ]);
        const { onSaved } = renderDialog();
        const priorLeaver = await box();
        if (isTickedFirst) await userEvent.click(priorLeaver);
        const code = screen.getByLabelText('Mã nhân viên');
        await enter(code);
        if (!isTickedFirst) await userEvent.click(priorLeaver);
        expect(code).toHaveValue('NV 0020');

        await save();

        expect(
          await screen.findByText(
            'Mã nhân viên chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại',
          ),
        ).toBeInTheDocument();
        expect(code).toHaveAttribute('aria-invalid', 'true');
        expect(bodies[0]).toMatchObject({ code: 'NV 0020' });
        expect(onSaved).not.toHaveBeenCalled();
      },
    );

    it('drops the sentences of the other kind of record when the box changes', async () => {
      answerSaves('/employees', [refuse('citizenId', EApiErrorCode.FieldRequired)]);
      renderDialog();
      const priorLeaver = await box();
      await save();
      await screen.findByText('Chưa nhập Số CCCD. Hãy nhập Số CCCD');

      await userEvent.click(priorLeaver);

      expect(screen.queryByText('Chưa nhập Số CCCD. Hãy nhập Số CCCD')).not.toBeInTheDocument();
    });

    it('reads in English (E53)', async () => {
      answerSaves('/employees/prior-leavers', [
        refuse('resignationDate', EApiErrorCode.PriorLeaverDateTooLate),
      ]);
      renderDialog({ locale: 'en' });
      await userEvent.click(await box('Left before 01/01/2027'));
      expect(screen.getByLabelText('Resignation date')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      expect(
        await screen.findByText(
          'Only someone who left before 01/01/2027 gets a resigned record. Add an ordinary record, then record the resignation',
        ),
      ).toBeInTheDocument();
    });
  });

  describe('for an ordinary record', () => {
    it('still takes any character in the code and sends no last working day (TASK-1288)', async () => {
      const bodies = answerSaves('/employees');
      renderDialog();
      await box();
      await userEvent.type(screen.getByLabelText('Mã nhân viên'), 'NV 20/A');
      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toEqual({
        code: 'NV 20/A',
        fullName: '',
        userId: null,
        departmentId: '',
        jobTitle: null,
        managerId: null,
        citizenId: null,
        personalTaxCode: null,
        socialInsuranceNo: null,
        hireDate: null,
        payrollAccount: null,
        acknowledged: [],
      });
    });

    it('has no box when it is edited, and refuses an account for a prior leaver (R48, 5i lý do 2)', async () => {
      const bodies = answerSaves('/employees/:id', [
        refuse('userId', EApiErrorCode.EmployeeLinkResignedUnlinked),
      ]);
      renderDialog({ employee: priorLeaverFixture });
      const dialog = await screen.findByRole('dialog');
      await within(dialog).findByLabelText('Mã nhân viên');
      expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();
      await save();

      expect(
        await screen.findByText(
          'Không đổi được tài khoản đăng nhập của hồ sơ này vì hồ sơ đã nghỉ việc và chưa nối tài khoản nào. Hãy giữ nguyên tài khoản đăng nhập',
        ),
      ).toBeInTheDocument();
      expect(bodies[0]).toEqual({
        fullName: priorLeaverFixture.fullName,
        userId: null,
        departmentId: 'dep-qc',
        jobTitle: 'Trưởng bộ phận QC',
        managerId: 'emp-1',
        hireDate: '2027-01-05',
        updatedAt: priorLeaverFixture.updatedAt,
      });
    });
  });
});
