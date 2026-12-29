import { useState } from 'react';

import { EApiErrorCode, EEmployeeStatus, EPayrollRequestKind } from '@finny/shared';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  dayInvalidText,
  employeeDetailFixture,
  employeeFormOptionsFixture,
  expectDayRefused,
  renderWithProviders,
  retypeDay,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { EmployeeFormDialog } from './employee-form-dialog';

import type { IApiFieldError, IEmployeeDetail, IEmployeeFormOptions } from '@finny/shared';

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
  options = employeeFormOptionsFixture,
}: {
  employee?: IEmployeeDetail;
  locale?: TLocale;
  options?: IEmployeeFormOptions;
} = {}) => {
  const onSaved = vi.fn<(saved: IEmployeeDetail) => void>();
  server.use(http.get('*/api/backend/employees/form-options', () => HttpResponse.json(options)));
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

  it('saves over the version the form was opened with, not one read meanwhile (E78)', async () => {
    const newer = {
      ...employeeDetailFixture,
      code: 'NV-MOI',
      updatedAt: '2027-02-01T03:00:00.000Z',
    };
    const bodies = answerSaves(`/employees/${employeeDetailFixture.id}`);
    server.use(
      http.get('*/api/backend/employees/form-options', () =>
        HttpResponse.json(employeeFormOptionsFixture),
      ),
    );
    const Page = () => {
      const [employee, setEmployee] = useState<IEmployeeDetail>(employeeDetailFixture);
      return (
        <>
          <button onClick={() => setEmployee(newer)} type="button">
            read again
          </button>
          <EmployeeFormDialog
            companyName="Mindra"
            employee={employee}
            onClose={vi.fn()}
            onSaved={vi.fn()}
          />
        </>
      );
    };
    renderWithProviders(<Page />, { locale: 'vi' });
    await userEvent.type(await screen.findByLabelText('Chức danh'), ' 2');

    fireEvent.click(screen.getByText('read again'));
    expect(await screen.findByText(/NV-MOI/)).toBeInTheDocument();
    await save();

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({
      jobTitle: `${employeeDetailFixture.jobTitle} 2`,
      updatedAt: employeeDetailFixture.updatedAt,
    });
  });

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

  describe('the phone number of the linked account (Bảng 4.8 dòng 7a, TASK-1458)', () => {
    const linked: IEmployeeDetail = {
      ...employeeDetailFixture,
      user: { id: 'u-qc', email: 'qc@mindra.vn', phone: '0912 345 678', isLocked: false },
    };
    const phoneBox = async () => screen.findByRole('textbox', { name: 'Số điện thoại' });

    it('is only shown on an edit, and is not sent (H90)', async () => {
      const bodies = answerSaves('/employees/:id');
      renderDialog({ employee: linked });
      const phone = await phoneBox();
      expect(phone).toHaveValue('0912 345 678');
      expect(phone).toHaveAttribute('readonly');

      await userEvent.type(phone, '999');
      expect(phone).toHaveValue('0912 345 678');
      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).not.toHaveProperty('phone');
    });

    it('is empty without a linked account (H90)', async () => {
      renderDialog({ employee: { ...linked, user: null } });
      expect(await phoneBox()).toHaveValue('');
    });

    it('empties while another account, or none, is chosen: it is of the linked one (E87)', async () => {
      renderDialog({ employee: linked });
      const phone = await phoneBox();

      await choose('Tài khoản người dùng', 'Không nối tài khoản');
      expect(phone).toHaveValue('');
      await choose('Tài khoản người dùng', 'Đặng Thu Trang · qc@mindra.vn');
      expect(phone).toHaveValue('0912 345 678');
    });

    it('is not on "Thêm nhân viên", whose record is linked to nothing yet', async () => {
      renderDialog();
      await screen.findByLabelText('Mã nhân viên');
      expect(screen.queryByLabelText('Số điện thoại')).not.toBeInTheDocument();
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
      });
    });

    it('offers no account on a resigned record that has none, which saves without one (H124, R48)', async () => {
      const bodies = answerSaves('/employees/:id');
      renderDialog({ employee: priorLeaverFixture });
      // Another dialog stands there until the form is ready.
      await screen.findByLabelText('Mã nhân viên');
      const dialog = screen.getByRole('dialog');
      expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Tài khoản người dùng')).not.toBeInTheDocument();
      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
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

  describe('a date that does not exist (US-09, MSG-CHUNG-16)', () => {
    const HIRE = 'Ngày vào làm';
    const RESIGNED = 'Ngày nghỉ việc';
    const nameNeeded = 'Chưa nhập Họ và tên. Hãy nhập Họ và tên';

    it('R80 "Ngày vào làm" of a record is refused, and nothing is sent', async () => {
      const bodies = answerSaves('/employees/:id');
      renderDialog({ employee: employeeDetailFixture });
      const dateBox = await screen.findByLabelText(HIRE);
      await retypeDay(dateBox, '31/06/2027');
      await save();

      await expectDayRefused(dateBox, HIRE, '31/06/2027');
      expect(bodies).toEqual([]);

      await userEvent.clear(dateBox);
      expect(screen.queryByText(dayInvalidText(HIRE))).not.toBeInTheDocument();
      await save();
      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ hireDate: null });
    });

    it('R81 both dates of a prior leaver are told with the boxes left empty, at once', async () => {
      const bodies = answerSaves('/employees/prior-leavers');
      renderDialog();
      await userEvent.click(await box());
      await retypeDay(screen.getByLabelText(HIRE), '31/0');
      await retypeDay(screen.getByLabelText(RESIGNED), '31/11/2026');
      await save();

      await expectDayRefused(screen.getByLabelText(HIRE), HIRE, '31/0');
      await expectDayRefused(screen.getByLabelText(RESIGNED), RESIGNED, '31/11/2026');
      [
        'Chưa nhập Mã nhân viên. Hãy nhập Mã nhân viên',
        nameNeeded,
        'Chưa nhập Phòng ban. Hãy nhập Phòng ban',
      ].forEach((sentence) => expect(screen.getByText(sentence)).toBeInTheDocument());
      // A prior leaver goes without the citizen id (QT-43.8 d).
      expect(screen.queryByText(/^Chưa nhập Số CCCD/)).not.toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('tells the wrong formats and the empty last day beside a wrong hire date', async () => {
      answerSaves('/employees/prior-leavers');
      renderDialog();
      await userEvent.click(await box());
      await userEvent.type(screen.getByLabelText('Số CCCD'), '123');
      await retypeDay(screen.getByLabelText(HIRE), '31/0');
      await save();

      await expectDayRefused(screen.getByLabelText(HIRE), HIRE, '31/0');
      expect(screen.getByLabelText('Số CCCD')).toHaveAttribute('aria-invalid', 'true');
      expect(
        screen.getByText('Chưa nhập Ngày nghỉ việc. Hãy nhập Ngày nghỉ việc'),
      ).toBeInTheDocument();
    });

    it.each([
      [
        'a last day from 2027 on (5l)',
        ['31/06/2020', '05/01/2027'],
        [
          dayInvalidText(HIRE),
          'Chỉ thêm hồ sơ đã nghỉ việc cho người nghỉ trước 01/01/2027. Hãy thêm như hồ sơ thường rồi ghi nhận nghỉ việc',
        ],
      ],
      [
        'a hire date before 2000 (5k)',
        ['01/01/1990', '31/11/2026'],
        [`${HIRE} có năm không hợp lý. Hãy kiểm tra lại năm`, dayInvalidText(RESIGNED)],
      ],
      [
        'a last day before 2000 (5k)',
        ['31/0', '01/01/1990'],
        [dayInvalidText(HIRE), `${RESIGNED} có năm không hợp lý. Hãy kiểm tra lại năm`],
      ],
    ])(
      'tells %s beside a date that does not exist, on one "Lưu"',
      async (_case, [hired = '', resigned = ''], sentences) => {
        const bodies = answerSaves('/employees/prior-leavers');
        renderDialog();
        await userEvent.click(await box());
        await userEvent.type(screen.getByLabelText('Mã nhân viên'), 'NV0019');
        await userEvent.type(screen.getByLabelText('Họ và tên'), 'Hoàng Thị Lụa');
        await choose('Phòng ban', 'QC · Bộ phận QC');
        await retypeDay(screen.getByLabelText(HIRE), hired);
        await retypeDay(screen.getByLabelText(RESIGNED), resigned);
        await save();

        await waitFor(() =>
          expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual(sentences),
        );
        expect(bodies).toEqual([]);
      },
    );

    it('tells a code of other characters, pasted, beside a wrong date (5b)', async () => {
      const bodies = answerSaves('/employees/prior-leavers');
      renderDialog();
      await userEvent.click(await box());
      await userEvent.click(screen.getByLabelText('Mã nhân viên'));
      await userEvent.paste('NV#19');
      await userEvent.type(screen.getByLabelText('Họ và tên'), 'Hoàng Thị Lụa');
      await choose('Phòng ban', 'QC · Bộ phận QC');
      await retypeDay(screen.getByLabelText(HIRE), '31/06/2020');
      await retypeDay(screen.getByLabelText(RESIGNED), '30/11/2026');
      await save();

      await waitFor(() =>
        expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
          'Mã nhân viên chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại',
          dayInvalidText(HIRE),
        ]),
      );
      expect(bodies).toEqual([]);
    });

    describe('on an edit, beside a wrong hire date (C2)', () => {
      /** Edits the record with a hire date that does not exist; the sentences "Lưu" then shows. */
      const saveWithWrongHireDate = async (
        employee: IEmployeeDetail,
        change?: () => Promise<void>,
      ) => {
        const bodies = answerSaves('/employees/:id');
        renderDialog({ employee });
        const dateBox = await screen.findByLabelText(HIRE);
        await change?.();
        await retypeDay(dateBox, '31/06/2027');
        await save();
        await expectDayRefused(dateBox, HIRE, '31/06/2027');
        expect(bodies).toEqual([]);
        return screen.getAllByRole('alert').map((alert) => alert.textContent);
      };
      const WRONG_HIRE = dayInvalidText(HIRE);
      const CITIZEN_NEEDED = 'Chưa nhập Số CCCD. Hãy nhập Số CCCD';

      it('asks for the citizen id of a working record that has none (QT-21 d)', async () => {
        expect(await saveWithWrongHireDate({ ...employeeDetailFixture, citizenId: null })).toEqual([
          CITIZEN_NEEDED,
          WRONG_HIRE,
        ]);
      });

      it('leaves the citizen id of a resigned record to the backend (QT-43.8 d)', async () => {
        expect(await saveWithWrongHireDate({ ...priorLeaverFixture, citizenId: null })).toEqual([
          WRONG_HIRE,
        ]);
      });

      it('refuses to change the account of a record with a resignation date (5i)', async () => {
        const leaving = { ...employeeDetailFixture, resignationDate: '2027-06-20' };
        expect(
          await saveWithWrongHireDate(leaving, () =>
            choose('Tài khoản người dùng', 'Không nối tài khoản'),
          ),
        ).toEqual([
          'Không đổi được tài khoản đăng nhập của hồ sơ này vì hồ sơ đã có ngày nghỉ việc 20/06/2027. Hãy giữ nguyên tài khoản đăng nhập',
          WRONG_HIRE,
        ]);
      });

      it('refuses to change the account while a request waits, after the resignation (5i, reasons 1 and 6)', async () => {
        const waiting = {
          ...employeeDetailFixture,
          pendingRequest: {
            id: 'req-1',
            kind: EPayrollRequestKind.Change,
            submittedAt: '2027-01-02T02:00:00.000Z',
            submittedBy: employeeDetailFixture.fullName,
            confirmerRole: null,
          },
        };
        const unlink = () => choose('Tài khoản người dùng', 'Không nối tài khoản');
        const [account] = await saveWithWrongHireDate(waiting, unlink);
        expect(account).toMatch(/đang có đề nghị đổi tài khoản nhận lương chờ xác nhận/);
        cleanup();

        const [first] = await saveWithWrongHireDate(
          { ...waiting, resignationDate: '2027-06-20' },
          unlink,
        );
        expect(first).toMatch(/đã có ngày nghỉ việc 20\/06\/2027/);
      });
    });

    it.each([
      [
        EApiErrorCode.EmployeeLinkHasResignation,
        ['2027-01-07'],
        'hồ sơ đã có ngày nghỉ việc 07/01/2027',
      ],
      [
        EApiErrorCode.EmployeeLinkLastWorkingRecord,
        ['Kế toán', 'Nhân sự'],
        'đây là hồ sơ Đang làm việc cuối cùng của tài khoản đang giữ vai trò Kế toán, Nhân sự',
      ],
      [
        EApiErrorCode.EmployeeLinkHasPayrollRequest,
        [],
        'hồ sơ đã nghỉ việc và đã có đề nghị đổi tài khoản nhận lương',
      ],
    ])(
      'gives the reason the backend refused the account for: %s (H122, R123, R124)',
      async (code, mentions, reason) => {
        answerSaves('/employees/:id', [refuse('userId', code, mentions)]);
        renderDialog({ employee: employeeDetailFixture });
        await screen.findByLabelText('Mã nhân viên');
        await save();

        expect(
          await screen.findByText(
            `Không đổi được tài khoản đăng nhập của hồ sơ này vì ${reason}. Hãy giữ nguyên tài khoản đăng nhập`,
          ),
        ).toBeInTheDocument();
      },
    );

    it.each([
      ['resigned with an account', { status: EEmployeeStatus.Resigned }],
      ['working without one', { user: null }],
      ['leaving without one', { user: null, resignationDate: '2027-06-20' }],
    ])('keeps the account box on a record %s (E125)', async (_case, changes) => {
      renderDialog({ employee: { ...employeeDetailFixture, ...changes } });

      expect(await screen.findByLabelText('Tài khoản người dùng')).toBeInTheDocument();
    });

    it('leaves the last working day out once the record is no prior leaver', async () => {
      const bodies = answerSaves('/employees');
      renderDialog();
      await userEvent.click(await box());
      await retypeDay(screen.getByLabelText(RESIGNED), '31/11/2026');
      await userEvent.click(await box());
      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).not.toHaveProperty('resignationDate');
    });

    it('FIN-02 US-02 E32 speaks English on the English screen', async () => {
      renderDialog({ employee: employeeDetailFixture, locale: 'en' });
      const dateBox = await screen.findByLabelText('Hire date');
      await retypeDay(dateBox, '31/06/2027');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      expect(
        await screen.findByText('Hire date is not valid. Enter the date as dd/mm/yyyy'),
      ).toBeInTheDocument();
    });
  });
});
