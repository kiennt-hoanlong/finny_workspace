import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { formatVnDateTime, hasUnsavedChanges } from '@/lib';
import {
  mindraFixture,
  myProfileFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
} from '@/test-utils';

import { MyProfile } from './my-profile';

import type { IMyProfile, IProfileSession } from '@finny/shared';

const PHONE_INVALID =
  'Số điện thoại không đúng định dạng. Hãy chỉ nhập chữ số và dấu cách, tối đa 30 ký tự';
/** What the empty choice of the default company reads (TASK-1369). */
const NO_COMPANY = 'Chọn pháp nhân';
const SAVED = 'Đã lưu thông tin của bạn';
const ENDED =
  'Đã kết thúc phiên trên thiết bị đó. Nếu nghi lộ mật khẩu, hãy đổi mật khẩu để kết thúc mọi phiên. Nếu mất thiết bị đang mở Lark, hãy báo quản trị viên khóa tài khoản Finny của bạn';
const [computer, phone] = myProfileFixture.sessions as [IProfileSession, IProfileSession];

/** Serves `profile` and counts how often it is read. */
const serveProfile = (profile: IMyProfile): { reads: number } => {
  const counter = { reads: 0 };
  server.use(
    http.get('*/api/backend/me/profile', () => {
      counter.reads += 1;
      return HttpResponse.json(profile);
    }),
  );
  return counter;
};

const answerSave = (respond: (body: unknown) => Response): unknown[] => {
  const bodies: unknown[] = [];
  server.use(
    http.patch('*/api/backend/me/profile', async ({ request }) => {
      const body = await request.json();
      bodies.push(body);
      return respond(body);
    }),
  );
  return bodies;
};

const renderProfile = async (profile: IMyProfile = myProfileFixture) => {
  const counter = serveProfile(profile);
  const view = renderWithProviders(
    <MyProfile loading={<p>loading profile</p>} renderError={() => <p>profile failed</p>} />,
    { locale: 'vi', route: '/profile' },
  );
  await screen.findByLabelText('Email');
  return { ...view, counter };
};

const getCard = (name: string) => within(screen.getByRole('region', { name }));

const getCellTexts = (name: string): string[][] =>
  getCard(name)
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent));

const typePhone = async (value: string): Promise<void> => {
  const input = screen.getByLabelText('Số điện thoại');
  await userEvent.clear(input);
  if (value) {
    await userEvent.click(input);
    await userEvent.paste(value);
  }
};

const save = async (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

describe('MyProfile', () => {
  it('shows the account: what is read-only, what can be edited and the previous login (H04, H05)', async () => {
    await renderProfile();

    expect(screen.getByLabelText('Email')).toHaveValue('qc@mindra.vn');
    expect(screen.getByLabelText('Email')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Họ và tên')).toHaveValue('QC Lead');
    expect(screen.getByLabelText('Họ và tên')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Số điện thoại')).toHaveValue('0912 000 111');
    expect(screen.getByLabelText('Số điện thoại')).not.toHaveAttribute('readonly');
    expect(screen.getByRole('combobox', { name: 'Pháp nhân mặc định' })).toHaveTextContent(
      'MDR · Mindra',
    );
    const previousLogin = formatVnDateTime(new Date('2027-01-08T10:42:00.000Z'));
    expect(previousLogin).toMatch(/^\d{2}\/01\/2027 \d{2}:42$/);
    expect(screen.getByLabelText('Lần đăng nhập gần nhất')).toHaveValue(previousLogin);
  });

  it('says "Chưa có" when there is no login before the one in use (H05)', async () => {
    await renderProfile({ ...myProfileFixture, previousLoginAt: null });
    expect(screen.getByLabelText('Lần đăng nhập gần nhất')).toHaveValue('Chưa có');
  });

  it('lists the employments with the departments the user heads (H04)', async () => {
    await renderProfile();
    expect(getCellTexts('Hồ sơ nhân viên')).toEqual([
      ['Pháp nhân', 'Phòng ban', 'Chức danh', 'Trưởng phòng của'],
      ['Mindra', 'QC', 'QC Lead', 'QC, Lab'],
    ]);
  });

  it('says to ask HR when the user has no employee record (H1c, v2.39)', async () => {
    await renderProfile({ ...myProfileFixture, employments: [] });
    expect(
      await screen.findByText(
        'Bạn chưa có hồ sơ nhân viên. Hãy liên hệ bộ phận Nhân sự nếu bạn là nhân viên của pháp nhân',
      ),
    ).toBeInTheDocument();
  });

  it('says under the personal data who corrects it (TASK-1354)', async () => {
    const company = myProfileFixture.personalData[0]?.companyName ?? '';
    await renderProfile();
    expect(
      getCard(`Tại ${company}`).getByText('Muốn sửa, hãy báo bộ phận Nhân sự'),
    ).toBeInTheDocument();
  });

  it('adds the resignation date column only when an employment has one', async () => {
    await renderProfile({
      ...myProfileFixture,
      employments: [
        ...myProfileFixture.employments,
        {
          companyId: 'c-1',
          companyName: 'Hoàn Long',
          departmentName: 'Sales',
          jobTitle: null,
          headOf: [],
          resignationDate: '2026-12-31',
        },
      ],
    });
    expect(getCellTexts('Hồ sơ nhân viên')).toEqual([
      ['Pháp nhân', 'Phòng ban', 'Chức danh', 'Trưởng phòng của', 'Ngày nghỉ việc'],
      ['Mindra', 'QC', 'QC Lead', 'QC, Lab', ''],
      ['Hoàn Long', 'Sales', '', '', '31/12/2026'],
    ]);
  });

  it('lists the roles, with the note of the report viewer role only (H06)', async () => {
    await renderProfile();
    expect(getCellTexts('Vai trò tại từng pháp nhân')).toEqual([
      ['Pháp nhân', 'Vai trò', 'Ghi chú'],
      ['Mindra', 'Manager', ''],
      ['Hoàn Long', 'Report viewer', 'Xem báo cáo: toàn bộ pháp nhân'],
    ]);
  });

  it('shows the cash sources the user keeps under the roles (FIN-02 H94)', async () => {
    await renderProfile({
      ...myProfileFixture,
      custodianOf: [
        { companyId: 'c-1', companyName: 'Hoàn Long', label: 'TM-HL Quỹ tiền mặt Hoàn Long' },
      ],
    });
    expect(
      getCard('Vai trò tại từng pháp nhân').getByText(
        'Người giữ quỹ của: TM-HL Quỹ tiền mặt Hoàn Long',
      ),
    ).toBeInTheDocument();
  });

  it('has no custodian line for a user who keeps no cash', async () => {
    await renderProfile();
    expect(screen.queryByText(/Người giữ quỹ của/)).not.toBeInTheDocument();
  });

  it('lists the open sessions and marks the one in use (H04)', async () => {
    await renderProfile();
    const time = (iso: string): string => formatVnDateTime(new Date(iso));
    expect(getCellTexts('Các phiên đang mở của mình')).toEqual([
      ['Thiết bị', 'Địa chỉ IP', 'Thời điểm bắt đầu', 'Hết hạn chậm nhất', 'Thao tác'],
      [
        'Máy tính · Chrome',
        '113.190.25.14',
        time(computer.startedAt),
        time(computer.endsBy),
        'Phiên hiện tại',
      ],
      ['Điện thoại', '113.190.25.14', time(phone.startedAt), time(phone.endsBy), 'Kết thúc'],
    ]);
    expect(getCard('Các phiên đang mở của mình').getAllByRole('button')).toHaveLength(1);
  });

  it('shows what the page hands in while the profile loads and when it cannot be read', async () => {
    server.use(http.get('*/api/backend/me/profile', () => HttpResponse.json({}, { status: 500 })));
    renderWithProviders(
      <MyProfile loading={<p>loading profile</p>} renderError={() => <p>profile failed</p>} />,
      { locale: 'vi' },
    );
    expect(screen.getByText('loading profile')).toBeInTheDocument();
    expect(await screen.findByText('profile failed')).toBeInTheDocument();
  });

  describe('for someone who resigned everywhere (H51)', () => {
    beforeEach(() => {
      server.use(
        http.get('*/api/backend/auth/me', () =>
          HttpResponse.json({ ...sessionUserFixture, activeCompany: null, hasResigned: true }),
        ),
      );
    });

    it('shows the phone and the default company to read only, with nothing to save', async () => {
      await renderProfile();

      const labels = [
        'Email',
        'Họ và tên',
        'Số điện thoại',
        'Pháp nhân mặc định',
        'Lần đăng nhập gần nhất',
      ];
      labels.forEach((label) => {
        expect(screen.getByLabelText(label)).toHaveAttribute('readonly');
      });
      expect(screen.getByLabelText('Số điện thoại')).toHaveValue('0912 000 111');
      expect(screen.getByLabelText('Pháp nhân mặc định')).toHaveValue('MDR · Mindra');
      // Nothing to save or pick in the account block; the payroll account of their record keeps
      // its own buttons (TASK-1353).
      const account = within(screen.getByRole('region', { name: 'Thông tin tài khoản' }));
      expect(account.queryByRole('combobox')).not.toBeInTheDocument();
      expect(account.queryByRole('button')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Đổi mật khẩu' })).not.toBeInTheDocument();
    });

    it('still offers the requests for the payroll account of their record (E59, TASK-1353)', async () => {
      await renderProfile();

      const record = within(screen.getByRole('region', { name: 'Tại Mindra' }));
      expect(
        record.getAllByRole('button').some(({ textContent }) => textContent.startsWith('Đề nghị')),
      ).toBe(true);
    });

    it('shows an empty phone and no default company as empty', async () => {
      await renderProfile({ ...myProfileFixture, phone: null, defaultCompanyId: null });

      expect(screen.getByLabelText('Số điện thoại')).toHaveValue('');
      expect(screen.getByLabelText('Pháp nhân mặc định')).toHaveValue('');
    });

    it('lists the open sessions and the one in use, without a way to end another', async () => {
      await renderProfile();

      const cells = getCellTexts('Các phiên đang mở của mình');
      expect(cells).toHaveLength(3);
      expect(cells[1]?.at(-1)).toBe('Phiên hiện tại');
      expect(cells[2]?.at(-1)).toBe('');
    });

    it('shows the other blocks as to anyone', async () => {
      await renderProfile();

      const blocks = ['Hồ sơ nhân viên', 'Vai trò tại từng pháp nhân'];
      blocks.forEach((name) => {
        expect(screen.getByRole('region', { name })).toBeInTheDocument();
      });
    });
  });

  describe('saving', () => {
    it('reports unsaved input while the phone is edited, and none once it is saved (v2.39, logout step 3)', async () => {
      answerSave((body) => HttpResponse.json({ ...myProfileFixture, ...(body as object) }));
      await renderProfile();
      expect(hasUnsavedChanges()).toBe(false);

      await typePhone('0912 345 678');
      expect(hasUnsavedChanges()).toBe(true);

      await save();
      expect(await screen.findByText(SAVED)).toBeInTheDocument();
      await waitFor(() => expect(hasUnsavedChanges()).toBe(false));
    });

    it('saves the phone and the default company, then says so (H07)', async () => {
      const bodies = answerSave((body) =>
        HttpResponse.json({ ...myProfileFixture, ...(body as object) }),
      );
      await renderProfile();
      await typePhone('0912 345 678');
      await userEvent.click(screen.getByRole('combobox', { name: 'Pháp nhân mặc định' }));
      await userEvent.click(screen.getByRole('option', { name: 'HL · Hoàn Long' }));
      await save();

      expect(await screen.findByText(SAVED)).toBeInTheDocument();
      expect(bodies).toEqual([{ phone: '0912 345 678', defaultCompanyId: 'c-1' }]);
      expect(screen.getByLabelText('Số điện thoại')).toHaveValue('0912 345 678');
      expect(screen.getByRole('combobox', { name: 'Pháp nhân mặc định' })).toHaveTextContent(
        'HL · Hoàn Long',
      );
    });

    it.each([
      ['a letter', '0912 abc'],
      ['a plus sign', '+84912345678'],
    ])('refuses a phone with %s and sends nothing (H3a, R07)', async (_case, value) => {
      const bodies = answerSave(() => HttpResponse.json(myProfileFixture));
      await renderProfile();
      await typePhone(value);
      await save();

      expect(await screen.findByRole('alert')).toHaveTextContent(PHONE_INVALID);
      expect(screen.getByRole('alert').textContent).toBe(PHONE_INVALID);
      expect(screen.getByLabelText('Số điện thoại')).toHaveAttribute('aria-invalid', 'true');
      expect(bodies).toEqual([]);
    });

    it('keeps 30 of 31 characters and says so on a longer paste (NFR 8, v2.39)', async () => {
      await renderProfile();
      const phoneBox = screen.getByLabelText('Số điện thoại');
      await userEvent.clear(phoneBox);
      await userEvent.paste('1'.repeat(31));

      expect(phoneBox).toHaveValue('1'.repeat(30));
      expect(
        screen.getByText('Số điện thoại tối đa 30 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
      ).toBeInTheDocument();
    });

    it.each([
      [
        '30 digits and spaces',
        `${'1'.repeat(14)} ${'2'.repeat(15)}`,
        `${'1'.repeat(14)} ${'2'.repeat(15)}`,
      ],
      ['an empty phone', '', null],
    ])('saves %s (E06)', async (_case, value, sent) => {
      const bodies = answerSave(() => HttpResponse.json(myProfileFixture));
      await renderProfile();
      await typePhone(value);
      await save();

      await waitFor(() =>
        expect(bodies).toEqual([{ phone: sent, defaultCompanyId: mindraFixture.id }]),
      );
    });

    it('stops saying "saved" once a later edit is refused in the browser', async () => {
      answerSave((body) => HttpResponse.json({ ...myProfileFixture, ...(body as object) }));
      await renderProfile();
      await typePhone('0912');
      await save();
      expect(await screen.findByText(SAVED)).toBeInTheDocument();

      await typePhone('0912a');
      await save();

      expect(await screen.findByText(PHONE_INVALID)).toBeInTheDocument();
      expect(screen.queryByText(SAVED)).not.toBeInTheDocument();
    });

    it('shows no default company when there is none and still saves the phone (E05)', async () => {
      const profile = { ...myProfileFixture, defaultCompanyId: null };
      const bodies = answerSave(() => HttpResponse.json(profile));
      await renderProfile(profile);
      expect(screen.getByRole('combobox', { name: 'Pháp nhân mặc định' })).toHaveTextContent(
        NO_COMPANY,
      );
      await typePhone('0988');
      await save();

      expect(await screen.findByText(SAVED)).toBeInTheDocument();
      expect(bodies).toEqual([{ phone: '0988', defaultCompanyId: null }]);
    });

    it('says why and reads the profile again when the default company is refused', async () => {
      const { counter } = await renderProfile();
      // By the time of the save, the role at Hoàn Long has been taken away.
      answerSave(() => {
        serveProfile({ ...myProfileFixture, selectableCompanies: [mindraFixture] });
        return HttpResponse.json({ code: EApiErrorCode.DefaultCompanyNotAllowed }, { status: 409 });
      });
      const company = screen.getByRole('combobox', { name: 'Pháp nhân mặc định' });
      await typePhone('0988');
      await userEvent.click(company);
      await userEvent.click(screen.getByRole('option', { name: 'HL · Hoàn Long' }));
      await save();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Pháp nhân mặc định phải là pháp nhân đang hoạt động mà bạn có vai trò. Hãy chọn pháp nhân khác',
      );
      await waitFor(() => expect(company).toHaveTextContent('MDR · Mindra'));
      expect(counter.reads).toBe(1);
      expect(screen.getByLabelText('Số điện thoại')).toHaveValue('0988');
      expect(screen.queryByText(SAVED)).not.toBeInTheDocument();
    });

    it('keeps what was typed when the save fails for another reason', async () => {
      answerSave(() => HttpResponse.json({}, { status: 500 }));
      await renderProfile();
      await typePhone('0988');
      await save();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Đã có lỗi xảy ra. Vui lòng thử lại.',
      );
      expect(screen.getByLabelText('Số điện thoại')).toHaveValue('0988');
    });

    it('shows the phone message when the server refuses the input (H3a)', async () => {
      answerSave(() =>
        HttpResponse.json({ code: EApiErrorCode.ValidationFailed }, { status: 400 }),
      );
      await renderProfile();
      await save();
      expect(await screen.findByRole('alert')).toHaveTextContent(PHONE_INVALID);
    });
  });

  describe('the empty choice of the default company (TASK-1369)', () => {
    const getCompanyBox = (): HTMLElement =>
      screen.getByRole('combobox', { name: 'Pháp nhân mặc định' });

    /** The rows of the open list, top to bottom: the text and whether it is the selected one. */
    const getChoices = (): [string, boolean][] =>
      screen
        .getAllByRole('option')
        .map((option) => [option.textContent, option.getAttribute('aria-selected') === 'true']);

    const getActiveChoice = (): HTMLElement | null =>
      document.getElementById(getCompanyBox().getAttribute('aria-activedescendant') ?? '');

    const answerWithWhatIsSent = (profile: IMyProfile = myProfileFixture): unknown[] =>
      answerSave((body) => HttpResponse.json({ ...profile, ...(body as object) }));

    it('comes first in the list, above the companies, while one of them is chosen (H19)', async () => {
      await renderProfile();
      await userEvent.click(getCompanyBox());

      expect(getChoices()).toEqual([
        [NO_COMPANY, false],
        ['HL · Hoàn Long', false],
        ['MDR · Mindra', true],
      ]);
    });

    it('is saved as no default company, with nothing said but "saved" (H20)', async () => {
      const bodies = answerWithWhatIsSent();
      await renderProfile();
      await userEvent.click(getCompanyBox());
      await userEvent.click(screen.getAllByRole('option')[0] as HTMLElement);
      await save();

      expect(await screen.findByText(SAVED)).toBeInTheDocument();
      expect(bodies).toEqual([{ phone: '0912 000 111', defaultCompanyId: null }]);
      expect(getCompanyBox()).toHaveTextContent(NO_COMPANY);
      expect(screen.getAllByRole('status').map((status) => status.textContent)).toEqual([SAVED]);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('is reached, chosen and saved with the keyboard alone (E13)', async () => {
      const bodies = answerWithWhatIsSent();
      await renderProfile();
      await userEvent.click(screen.getByLabelText('Số điện thoại'));
      await userEvent.tab();
      expect(getCompanyBox()).toHaveFocus();

      await userEvent.keyboard('{Enter}');
      expect(getActiveChoice()).toHaveTextContent('MDR · Mindra');
      await userEvent.keyboard('{Home}');
      expect(getActiveChoice()).toBe(screen.getAllByRole('option')[0]);
      expect(getActiveChoice()).toHaveTextContent(NO_COMPANY);
      await userEvent.keyboard('{Enter}');
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      expect(getCompanyBox()).toHaveTextContent(NO_COMPANY);
      expect(getCompanyBox()).toHaveFocus();

      // The read-only previous login sits between the company and the button.
      await userEvent.tab();
      await userEvent.tab();
      expect(screen.getByRole('button', { name: 'Lưu' })).toHaveFocus();
      await userEvent.keyboard('{Enter}');

      expect(await screen.findByText(SAVED)).toBeInTheDocument();
      expect(bodies).toEqual([{ phone: '0912 000 111', defaultCompanyId: null }]);
    });

    it('is the selected one when there is no default, and stays once a company is saved (E14)', async () => {
      const profile = { ...myProfileFixture, defaultCompanyId: null };
      const bodies = answerWithWhatIsSent(profile);
      await renderProfile(profile);
      await userEvent.click(getCompanyBox());
      expect(getChoices()).toEqual([
        [NO_COMPANY, true],
        ['HL · Hoàn Long', false],
        ['MDR · Mindra', false],
      ]);

      await userEvent.click(screen.getByRole('option', { name: 'MDR · Mindra' }));
      await save();

      expect(await screen.findByText(SAVED)).toBeInTheDocument();
      expect(bodies).toEqual([{ phone: '0912 000 111', defaultCompanyId: mindraFixture.id }]);
      expect(getCompanyBox()).toHaveTextContent('MDR · Mindra');
      await userEvent.click(getCompanyBox());
      expect(getChoices()).toEqual([
        [NO_COMPANY, false],
        ['HL · Hoàn Long', false],
        ['MDR · Mindra', true],
      ]);
    });

    it('is the only one for someone without a role, who still saves the phone (E15)', async () => {
      const profile = {
        ...myProfileFixture,
        defaultCompanyId: null,
        selectableCompanies: [],
        roles: [],
      };
      const bodies = answerWithWhatIsSent(profile);
      await renderProfile(profile);
      await userEvent.click(getCompanyBox());
      expect(getChoices()).toEqual([[NO_COMPANY, true]]);
      await userEvent.keyboard('{Escape}');

      await typePhone('0988');
      await save();

      expect(await screen.findByText(SAVED)).toBeInTheDocument();
      expect(bodies).toEqual([{ phone: '0988', defaultCompanyId: null }]);
      expect(getCompanyBox()).toHaveTextContent(NO_COMPANY);
    });
  });

  describe('ending another session', () => {
    const answerEnd = (respond: () => Response): string[] => {
      const ended: string[] = [];
      server.use(
        http.delete('*/api/backend/me/sessions/:id', ({ params }) => {
          ended.push(String(params.id));
          return respond();
        }),
      );
      return ended;
    };

    const askToEnd = async (): Promise<void> =>
      userEvent.click(screen.getByRole('button', { name: 'Kết thúc' }));

    it('asks with the device and the address, ends the session and reads the list again (H08)', async () => {
      const ended = answerEnd(() => new HttpResponse(null, { status: 204 }));
      const { counter } = await renderProfile();
      await askToEnd();

      const dialog = screen.getByRole('dialog', {
        name: 'Kết thúc phiên trên Điện thoại, IP 113.190.25.14?',
      });
      expect(ended).toEqual([]);
      await userEvent.click(within(dialog).getByRole('button', { name: 'Kết thúc phiên' }));

      expect(await screen.findByText(ENDED)).toBeInTheDocument();
      expect(ended).toEqual(['s-2']);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await waitFor(() => expect(counter.reads).toBe(2));
    });

    it('ends nothing when the question is cancelled', async () => {
      const ended = answerEnd(() => new HttpResponse(null, { status: 204 }));
      await renderProfile();
      await askToEnd();
      await userEvent.click(screen.getByRole('button', { name: 'Không' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(ended).toEqual([]);
      expect(screen.queryByText(ENDED)).not.toBeInTheDocument();
    });

    it('reads the list again when the session had already ended', async () => {
      answerEnd(() => HttpResponse.json({ code: EApiErrorCode.SessionNotFound }, { status: 404 }));
      const { counter } = await renderProfile();
      await askToEnd();
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Kết thúc phiên' }),
      );

      expect(await screen.findByRole('alert')).toHaveTextContent('Phiên này đã kết thúc từ trước');
      await waitFor(() => expect(counter.reads).toBe(2));
      expect(screen.queryByText(ENDED)).not.toBeInTheDocument();
    });

    it('says to log out instead when the backend takes it for the session in use', async () => {
      answerEnd(() =>
        HttpResponse.json({ code: EApiErrorCode.CannotEndCurrentSession }, { status: 409 }),
      );
      await renderProfile();
      await askToEnd();
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Kết thúc phiên' }),
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Không kết thúc được phiên đang dùng ở đây. Hãy dùng Đăng xuất',
      );
    });
  });
});
