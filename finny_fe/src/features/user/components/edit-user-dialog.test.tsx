import { useState } from 'react';

import { CONFIRM_PASSWORD_HEADER, EApiErrorCode } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  hoanLongFixture,
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  userDetailFixture,
} from '@/test-utils';

import { EditUserDialog } from './edit-user-dialog';

import type { IUserDetail } from '@finny/shared';

const NAME = userDetailFixture.name;
const EMAIL_LOCKED =
  'Email của người giữ vai trò này chỉ đổi được theo văn bản của Tổng giám đốc. Hãy gửi văn bản cho đội phát triển';
const PASSWORD = 'Mật khẩu hiện tại';

interface ISentSave {
  body: unknown;
  password: string | null;
}

/** Answers `PATCH /users/:id` with `respond` and keeps what every request carried. */
const answerSave = (respond: (body: unknown) => Response) => {
  const saves: ISentSave[] = [];
  server.use(
    http.patch('*/api/backend/users/:id', async ({ request }) => {
      const body = await request.json();
      saves.push({ body, password: request.headers.get(CONFIRM_PASSWORD_HEADER) });
      return respond(body);
    }),
  );
  return saves;
};

const acceptSave = (user: IUserDetail = userDetailFixture) =>
  answerSave((body) => HttpResponse.json({ ...user, ...(body as object) }));

const renderDialog = (user: IUserDetail = userDetailFixture, isCompanyActive = true) => {
  const activeCompany = { ...mindraFixture, isActive: isCompanyActive };
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany }),
    ),
  );
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const view = renderWithProviders(
    <EditUserDialog isOpen onClose={onClose} onSaved={onSaved} user={user} />,
    { locale: 'vi' },
  );
  return { ...view, onClose, onSaved };
};

const retype = async (label: string, value: string): Promise<void> => {
  const box = screen.getByLabelText(label);
  await userEvent.clear(box);
  await userEvent.type(box, value);
};

const save = async (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

describe('EditUserDialog', () => {
  it('is the dialog of the design, filled with the account', () => {
    renderDialog();
    expect(screen.getByRole('dialog', { name: 'Sửa người dùng' })).toHaveTextContent(NAME);
    expect(screen.getByLabelText('Email')).toHaveValue('qc@mindra.vn');
    expect(screen.getByLabelText('Họ và tên')).toHaveValue(NAME);
    expect(screen.getByLabelText('Số điện thoại')).toHaveValue('0912 345 678');
    const company = screen.getByRole('combobox', { name: 'Pháp nhân mặc định' });
    expect(company).toBeEnabled();
    expect(company).toHaveTextContent('MDR · Mindra');
    expect(screen.queryByLabelText(PASSWORD)).not.toBeInTheDocument();
  });

  it('closes on "Hủy" without saving', async () => {
    const saves = acceptSave();
    const { onClose, onSaved } = renderDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSaved).not.toHaveBeenCalled();
    expect(saves).toEqual([]);
  });

  it('has what other screens show of the person read again after a save (H63)', async () => {
    acceptSave();
    const { queryClient, onSaved } = renderDialog();
    const elsewhere = [
      ['employees', 'list'],
      ['departments', 'tree'],
      ['journal-entries', 'detail'],
    ];
    elsewhere.forEach((queryKey) => queryClient.setQueryData(queryKey, { name: NAME }));
    await retype('Họ và tên', 'Tên mới');
    await save();

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    await waitFor(() =>
      expect(
        elsewhere.map((queryKey) => queryClient.getQueryState(queryKey)?.isInvalidated),
      ).toEqual([true, true, true]),
    );
  });

  it('saves name, phone and default company without a password, then closes (H06)', async () => {
    const user = { ...userDetailFixture, selectableCompanies: [hoanLongFixture, mindraFixture] };
    const saves = acceptSave(user);
    const { onClose, onSaved, router } = renderDialog(user);
    await retype('Họ và tên', 'Phạm Thị Lan');
    await retype('Số điện thoại', '0988 000 111');
    await userEvent.click(screen.getByRole('combobox', { name: 'Pháp nhân mặc định' }));
    await userEvent.click(screen.getByRole('option', { name: 'HL · Hoàn Long' }));
    await save();

    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith([
        { tone: 'success', text: 'Đã lưu thông tin của Phạm Thị Lan' },
      ]),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(saves).toEqual([
      {
        body: {
          email: 'qc@mindra.vn',
          name: 'Phạm Thị Lan',
          phone: '0988 000 111',
          defaultCompanyId: hoanLongFixture.id,
          updatedAt: user.updatedAt,
        },
        password: null,
      },
    ]);
    // The account page stays: the dialog sits over it.
    expect(router.state.location.pathname).toBe('/');
  });

  it('offers an empty choice above the companies, saved as no default company (H27, TASK-1369)', async () => {
    const saves = acceptSave();
    const { onSaved } = renderDialog();
    const company = screen.getByRole('combobox', { name: 'Pháp nhân mặc định' });
    expect(company).toHaveTextContent('MDR · Mindra');
    await userEvent.click(company);
    const options = screen.getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Chọn pháp nhân', 'MDR · Mindra']);

    await userEvent.click(options[0] as HTMLElement);
    expect(company).toHaveTextContent('Chọn pháp nhân');
    await save();

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(saves).toHaveLength(1);
    expect(saves[0]?.body).toMatchObject({ defaultCompanyId: null });
  });

  it('starts blank for an account without a default company, which can then be chosen', async () => {
    const user = { ...userDetailFixture, defaultCompanyId: null };
    const saves = acceptSave(user);
    renderDialog(user);
    const company = screen.getByRole('combobox', { name: 'Pháp nhân mặc định' });
    expect(company).toHaveTextContent('Chọn pháp nhân');
    await save();
    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]?.body).toMatchObject({ defaultCompanyId: null });
  });

  it('checks the fields like the add dialog (3a, 3d)', async () => {
    const saves = acceptSave();
    renderDialog();
    await userEvent.clear(screen.getByLabelText('Họ và tên'));
    await retype('Số điện thoại', '09x');
    await save();

    expect(await screen.findByText('Chưa nhập Họ và tên. Hãy nhập Họ và tên')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Số điện thoại không đúng định dạng. Hãy chỉ nhập chữ số và dấu cách, tối đa 30 ký tự',
      ),
    ).toBeInTheDocument();
    expect(saves).toEqual([]);
  });

  it('shows the email read-only with the reason for the roles of 3e (R04)', () => {
    renderDialog({
      ...userDetailFixture,
      actions: { ...userDetailFixture.actions, canChangeEmail: false },
    });
    expect(screen.getByLabelText('Email')).toHaveAttribute('readonly');
    expect(screen.getByText(EMAIL_LOCKED)).toBeInTheDocument();
  });

  it('lets the email of anyone else be typed over', () => {
    renderDialog();
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('readonly');
    expect(screen.queryByText(EMAIL_LOCKED)).not.toBeInTheDocument();
  });

  it('asks for the password inside the dialog once the email of someone else changes (H07)', async () => {
    const saves = acceptSave();
    const { onSaved } = renderDialog();
    await retype('Email', 'lan@mindra.vn');

    expect(screen.getByRole('status')).toHaveTextContent(
      `Đổi email sẽ kết thúc mọi phiên của ${NAME}Hệ thống gửi email bảo mật tới cả địa chỉ cũ và địa chỉ mới.`,
    );
    expect(
      screen.getByText(
        'Đổi email của người khác cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn',
      ),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(PASSWORD), 'password123');
    await save();

    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith([
        {
          tone: 'success',
          text: `Đã lưu thông tin của ${NAME}. Người này đã bị đăng xuất khỏi mọi thiết bị và nhận email báo ở cả địa chỉ cũ và mới`,
        },
      ]),
    );
    expect(saves).toEqual([
      {
        body: {
          email: 'lan@mindra.vn',
          name: NAME,
          phone: '0912 345 678',
          defaultCompanyId: mindraFixture.id,
          updatedAt: userDetailFixture.updatedAt,
        },
        password: 'password123',
      },
    ]);
  });

  it('shows the password typed for a new email on request (mục 6 dòng 22 f, H31)', async () => {
    renderDialog();
    await retype('Email', 'lan@mindra.vn');
    const box = screen.getByLabelText(PASSWORD);
    await userEvent.type(box, 'password123');
    expect(box).toHaveAttribute('type', 'password');

    await userEvent.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));

    expect(box).toHaveAttribute('type', 'text');
  });

  it('hides the password again when the email is typed back', async () => {
    renderDialog();
    await retype('Email', 'lan@mindra.vn');
    expect(screen.getByLabelText(PASSWORD)).toBeInTheDocument();
    await retype('Email', 'QC@mindra.vn');
    expect(screen.queryByLabelText(PASSWORD)).not.toBeInTheDocument();
  });

  it('asks nothing on "Hủy" once the email is typed back, though a password was typed (H54)', async () => {
    const { onClose } = renderDialog();
    await retype('Email', 'lan@mindra.vn');
    await userEvent.type(screen.getByLabelText(PASSWORD), 'password123');
    await retype('Email', userDetailFixture.email);

    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not close the form opened after a slow save was left (H56)', async () => {
    let release = (): void => undefined;
    const answered = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.patch('*/api/backend/users/:id', async () => {
        await answered;
        return HttpResponse.json(userDetailFixture);
      }),
    );
    const { onSaved, onClose, unmount } = renderDialog();
    await retype('Họ và tên', 'Phạm Thị Lan');
    await save();

    unmount();
    release();

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('saves over the version the form was opened with, not one read meanwhile (H57)', async () => {
    const saves = acceptSave();
    const newer = { ...userDetailFixture, name: 'Tên mới', updatedAt: '2027-01-05T03:00:00.000Z' };
    const Page = () => {
      const [user, setUser] = useState<IUserDetail>(userDetailFixture);
      return (
        <>
          <button onClick={() => setUser(newer)} type="button">
            read again
          </button>
          <EditUserDialog isOpen onClose={vi.fn()} onSaved={vi.fn()} user={user} />
        </>
      );
    };
    renderWithProviders(<Page />, { locale: 'vi' });
    await retype('Số điện thoại', '0987 111 222');

    fireEvent.click(screen.getByText('read again'));
    expect(await screen.findByText('Tên mới')).toBeInTheDocument();
    await save();

    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]?.body).toMatchObject({ updatedAt: userDetailFixture.updatedAt });
  });

  it('does not save a new email without the password (R05)', async () => {
    const saves = acceptSave();
    renderDialog();
    await retype('Email', 'lan@mindra.vn');
    await save();

    expect(
      await screen.findByText('Chưa nhập Mật khẩu hiện tại. Hãy nhập Mật khẩu hiện tại'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(PASSWORD)).toBeInvalid();
    expect(saves).toEqual([]);
  });

  it('stays open on a wrong password and saves nothing (R05)', async () => {
    answerSave(() =>
      HttpResponse.json({ code: EApiErrorCode.PasswordConfirmationWrong }, { status: 403 }),
    );
    const { onClose, onSaved } = renderDialog();
    await retype('Email', 'lan@mindra.vn');
    await userEvent.type(screen.getByLabelText(PASSWORD), 'wrong-password');
    await save();

    expect(
      await screen.findByText('Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn'),
    ).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says until when the editor is locked after too many wrong passwords (R05)', async () => {
    answerSave(() =>
      HttpResponse.json(
        { code: EApiErrorCode.LoginLockStarted, retryAfterSeconds: 900, failedAttempts: 5 },
        { status: 429 },
      ),
    );
    renderDialog();
    await retype('Email', 'lan@mindra.vn');
    await userEvent.type(screen.getByLabelText(PASSWORD), 'wrong-password');
    await save();

    expect(
      await screen.findByText(
        /^Bạn đã nhập sai 5 lần\. Tài khoản bị khóa tạm đến \d{2}:\d{2}\. Hãy thử lại sau$/,
      ),
    ).toBeInTheDocument();
  });

  it('does not keep the password in the mutation cache', async () => {
    answerSave(() =>
      HttpResponse.json({ code: EApiErrorCode.PasswordConfirmationWrong }, { status: 403 }),
    );
    const { queryClient } = renderDialog();
    await retype('Email', 'lan@mindra.vn');
    await userEvent.type(screen.getByLabelText(PASSWORD), 'wrong-password');
    await save();
    await screen.findByText('Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn');

    const cached = JSON.stringify(
      queryClient
        .getMutationCache()
        .getAll()
        .map(({ state }) => state),
    );
    expect(cached).not.toContain('wrong-password');
  });

  it('needs no password for a change of the editor’s own email', async () => {
    const self = { ...userDetailFixture, isSelf: true };
    const saves = acceptSave(self);
    renderDialog(self);
    await retype('Email', 'lan@mindra.vn');
    expect(screen.queryByLabelText(PASSWORD)).not.toBeInTheDocument();
    await save();

    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]?.password).toBeNull();
  });

  it.each([
    [
      'someone else’s newer save (E03, MSG-CHUNG-02)',
      EApiErrorCode.RecordChanged,
      ['USER', 'Phạm Thị Lan', '', 'Trần Thị B', 'COMPANY_ADMIN', '2026-12-30T04:40:00.000Z'],
      'Người dùng Phạm Thị Lan đã được Trần Thị B, Quản trị, đổi lúc 11:40 30/12/2026. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'the editor’s own save in another tab (MSG-CHUNG-03)',
      EApiErrorCode.RecordChangedByYou,
      ['USER', 'Phạm Thị Lan', '', '2026-12-30T04:40:00.000Z'],
      'Bạn vừa đổi người dùng Phạm Thị Lan ở thẻ trình duyệt khác lúc 11:40 30/12/2026. Hãy tải lại trang để xem bản mới nhất',
    ],
  ])('refuses a save over %s', async (_case, code, mentions, sentence) => {
    answerSave(() => HttpResponse.json({ code, mentions }, { status: 409 }));
    const { onSaved, onClose } = renderDialog();
    await retype('Họ và tên', 'Phạm Thị Lan');
    await save();

    expect(await screen.findByText(sentence)).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the dialog and what was typed when the audit log could not be written (FIN-21 6a)', async () => {
    answerSave(() =>
      HttpResponse.json({ code: EApiErrorCode.AuditLogWriteFailed }, { status: 500 }),
    );
    const { onSaved, onClose } = renderDialog();
    await retype('Họ và tên', 'Phạm Thị Lan');
    await save();

    expect(
      await screen.findByText(
        'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại',
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Họ và tên')).toHaveValue('Phạm Thị Lan');
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says nothing was saved and keeps what was typed when the connection is lost (R51)', async () => {
    answerSave(() => HttpResponse.error());
    const { onClose } = renderDialog();
    await retype('Họ và tên', 'Phạm Thị Lan');
    await save();

    expect(
      await screen.findByText(
        'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Họ và tên')).toHaveValue('Phạm Thị Lan');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the general message for any other server error (FIN-21 6a, R07)', async () => {
    answerSave(() => HttpResponse.json({ code: EApiErrorCode.Internal }, { status: 500 }));
    renderDialog();
    await retype('Họ và tên', 'Phạm Thị Lan');
    await save();

    expect(await screen.findByText('Đã có lỗi xảy ra. Vui lòng thử lại.')).toBeInTheDocument();
    expect(
      screen.queryByText('Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại'),
    ).not.toBeInTheDocument();
  });

  it('says the new email already has an account (3c)', async () => {
    answerSave(() => HttpResponse.json({ code: EApiErrorCode.EmailTaken }, { status: 409 }));
    renderDialog();
    await retype('Email', 'thanhbe@hoanlong.vn');
    await userEvent.type(screen.getByLabelText(PASSWORD), 'password123');
    await save();

    expect(
      await screen.findByText('Email này đã có tài khoản. Hãy dùng tài khoản đó'),
    ).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Mở tài khoản này' })).toHaveAttribute(
      'href',
      '/system/users/u-new',
    );
  });

  it('leaves only the email editable while the working company is inactive (QT-16.3)', async () => {
    const saves = acceptSave();
    renderDialog(userDetailFixture, false);

    await waitFor(() => expect(screen.getByLabelText('Họ và tên')).toHaveAttribute('readonly'));
    expect(screen.getByLabelText('Số điện thoại')).toHaveAttribute('readonly');
    expect(screen.getByRole('combobox', { name: 'Pháp nhân mặc định' })).toBeDisabled();
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('readonly');

    await retype('Email', 'lan@mindra.vn');
    await userEvent.type(screen.getByLabelText(PASSWORD), 'password123');
    await save();

    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]?.body).toEqual({
      email: 'lan@mindra.vn',
      name: NAME,
      phone: '0912 345 678',
      defaultCompanyId: mindraFixture.id,
      updatedAt: userDetailFixture.updatedAt,
    });
  });

  it('keeps every field editable at an active company', async () => {
    renderDialog();
    await screen.findByRole('dialog');
    expect(screen.getByLabelText('Họ và tên')).not.toHaveAttribute('readonly');
    expect(screen.getByLabelText('Số điện thoại')).not.toHaveAttribute('readonly');
  });

  it('says the company is inactive when the backend refuses the save for it', async () => {
    answerSave(() => HttpResponse.json({ code: EApiErrorCode.CompanyInactive }, { status: 403 }));
    renderDialog();
    await retype('Họ và tên', 'Phạm Thị Lan');
    await save();

    expect(
      await screen.findByText(
        'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
      ),
    ).toBeInTheDocument();
  });

  it('says so when the chosen default company is no longer allowed (R16)', async () => {
    answerSave(() =>
      HttpResponse.json({ code: EApiErrorCode.DefaultCompanyNotAllowed }, { status: 409 }),
    );
    renderDialog();
    await save();

    expect(
      await screen.findByText(
        'Pháp nhân mặc định phải là pháp nhân đang hoạt động mà người này có vai trò. Hãy chọn pháp nhân khác',
      ),
    ).toBeInTheDocument();
  });
});
