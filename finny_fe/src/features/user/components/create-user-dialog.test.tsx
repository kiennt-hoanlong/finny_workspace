import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { hasUnsavedChanges } from '@/lib';
import {
  createdUserFixture,
  renderWithProviders,
  server,
  userListItemFixture,
  userPageFixture,
} from '@/test-utils';

import { formatValidUntil } from '../format';
import { CreateUserDialog } from './create-user-dialog';

const PHONE_INVALID =
  'Số điện thoại không đúng định dạng. Hãy chỉ nhập chữ số và dấu cách, tối đa 30 ký tự';
const EMAIL_INVALID = 'Email không đúng định dạng. Hãy nhập dạng ketoan@congty.vn';
const EMAIL_TAKEN = 'Email này đã có tài khoản. Hãy dùng tài khoản đó';

/** Answers `POST /users` with `respond` and keeps every body sent. */
const answerCreate = (respond: () => Response = () => HttpResponse.json(createdUserFixture)) => {
  const bodies: unknown[] = [];
  server.use(
    http.post('*/api/backend/users', async ({ request }) => {
      bodies.push(await request.json());
      return respond();
    }),
  );
  return bodies;
};

const renderForm = () => {
  const onClose = vi.fn();
  const view = renderWithProviders(<CreateUserDialog isOpen onClose={onClose} />, {
    locale: 'vi',
  });
  return { ...view, onClose };
};

const fill = async (label: string, value: string): Promise<void> => {
  const box = screen.getByLabelText(label);
  await userEvent.clear(box);
  if (value) await userEvent.type(box, value);
};

const NOT_SAVED =
  'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại';

const save = async (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

describe('CreateUserDialog', () => {
  it('reports unsaved input while something is typed, and none once the dialog is gone (v2.39)', async () => {
    const { unmount } = renderForm();
    expect(hasUnsavedChanges()).toBe(false);

    await fill('Họ và tên', 'Trưởng bộ phận QC');
    expect(hasUnsavedChanges()).toBe(true);

    unmount();
    expect(hasUnsavedChanges()).toBe(false);
  });

  it('is the dialog of the design: title, what happens to the password, the fields (H04)', () => {
    renderForm();
    expect(screen.getByRole('dialog', { name: 'Thêm người dùng' })).toHaveTextContent(
      'Finny gửi mật khẩu tạm có hạn 24 giờ tới email này. Người tạo không nhìn thấy mật khẩu.',
    );
    expect(screen.getAllByRole('textbox').map((box) => box.id)).toEqual([
      'user-email',
      'user-name',
      'user-phone',
    ]);
    expect(screen.getByText('Chỉ chữ số và dấu cách, tối đa 30 ký tự')).toBeInTheDocument();
  });

  it('shows the default company as chosen later: no company to pick at creation (QT-08)', () => {
    renderForm();
    const company = screen.getByRole('combobox', { name: 'Pháp nhân mặc định' });
    expect(company).toBeDisabled();
    expect(company).toHaveTextContent('Tự điền ở lần gán vai trò đầu tiên');
    expect(
      screen.getByText('Chỉ chọn trong các pháp nhân người này có vai trò'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
  });

  it('shows nothing while it is closed', () => {
    renderWithProviders(<CreateUserDialog isOpen={false} onClose={vi.fn()} />, { locale: 'vi' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes on "Hủy" without creating anything', async () => {
    const bodies = answerCreate();
    const { onClose } = renderForm();
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(bodies).toEqual([]);
  });

  it('names every missing required field at once and marks it (3a, R01)', async () => {
    const bodies = answerCreate();
    renderForm();
    await save();

    expect(await screen.findByText('Chưa nhập Email. Hãy nhập Email')).toBeInTheDocument();
    expect(screen.getByText('Chưa nhập Họ và tên. Hãy nhập Họ và tên')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInvalid();
    expect(screen.getByLabelText('Họ và tên')).toBeInvalid();
    expect(screen.getByLabelText('Số điện thoại')).toBeValid();
    expect(bodies).toEqual([]);
  });

  it.each(['khong-phai-email', `${'a'.repeat(250)}@m.vn`])(
    'refuses the email %s (3b, R02)',
    async (email) => {
      const bodies = answerCreate();
      renderForm();
      await fill('Email', email);
      await fill('Họ và tên', 'Trưởng bộ phận QC');
      await save();

      expect(await screen.findByText(EMAIL_INVALID)).toBeInTheDocument();
      expect(bodies).toEqual([]);
    },
  );

  it.each(['0912-345-678 (văn phòng)'])('refuses the phone number %s (3d, R02)', async (phone) => {
    const bodies = answerCreate();
    renderForm();
    await fill('Email', 'qc@mindra.vn');
    await fill('Họ và tên', 'Trưởng bộ phận QC');
    await fill('Số điện thoại', phone);
    await save();

    expect(await screen.findByText(PHONE_INVALID)).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('takes no more than the limit of a box, and says so when a paste is cut (NFR 8, v2.39)', async () => {
    renderForm();
    await fill('Số điện thoại', '1'.repeat(31));
    expect(screen.getByLabelText('Số điện thoại')).toHaveValue('1'.repeat(30));

    await userEvent.clear(screen.getByLabelText('Họ và tên'));
    await userEvent.click(screen.getByLabelText('Họ và tên'));
    await userEvent.paste('N'.repeat(201));

    expect(screen.getByLabelText('Họ và tên')).toHaveValue('N'.repeat(200));
    expect(
      screen.getByText('Họ và tên tối đa 200 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  it('reports a wrong email and a wrong phone number together (R02)', async () => {
    answerCreate();
    renderForm();
    await fill('Email', 'qc@');
    await fill('Họ và tên', 'Trưởng bộ phận QC');
    await fill('Số điện thoại', '09a');
    await save();

    expect(await screen.findByText(EMAIL_INVALID)).toBeInTheDocument();
    expect(screen.getByText(PHONE_INVALID)).toBeInTheDocument();
  });

  it('accepts the longest values of Bảng 4.4 (E05)', async () => {
    const bodies = answerCreate();
    renderForm();
    const email = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(58)}.vn`;
    expect(email).toHaveLength(254);
    await userEvent.click(screen.getByLabelText('Email'));
    await userEvent.paste(email);
    await userEvent.click(screen.getByLabelText('Họ và tên'));
    await userEvent.paste('n'.repeat(200));
    await userEvent.click(screen.getByLabelText('Số điện thoại'));
    await userEvent.paste('1'.repeat(30));
    await save();

    await waitFor(() =>
      expect(bodies).toEqual([{ email, name: 'n'.repeat(200), phone: '1'.repeat(30) }]),
    );
  });

  it('links to the account that already uses the email (3c, R03)', async () => {
    const searches: (string | null)[] = [];
    answerCreate(() => HttpResponse.json({ code: EApiErrorCode.EmailTaken }, { status: 409 }));
    server.use(
      http.get('*/api/backend/users', ({ request }) => {
        searches.push(new URL(request.url).searchParams.get('q'));
        return HttpResponse.json(userPageFixture);
      }),
    );
    const { router } = renderForm();
    await fill('Email', ' QC@mindra.vn ');
    await fill('Họ và tên', 'Trưởng bộ phận QC');
    await save();

    expect(await screen.findByText(EMAIL_TAKEN)).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInvalid();
    expect(await screen.findByRole('link', { name: 'Mở tài khoản này' })).toHaveAttribute(
      'href',
      `/system/users/${userListItemFixture.id}`,
    );
    expect(searches).toEqual(['qc@mindra.vn']);
    expect(router.state.location.pathname).toBe('/');
  });

  it('still says the email is taken when the list does not show that account (3c)', async () => {
    answerCreate(() => HttpResponse.json({ code: EApiErrorCode.EmailTaken }, { status: 409 }));
    server.use(
      http.get('*/api/backend/users', () => HttpResponse.json({ ...userPageFixture, items: [] })),
    );
    renderForm();
    await fill('Email', 'qc@mindra.vn');
    await fill('Họ và tên', 'Trưởng bộ phận QC');
    await save();

    expect(await screen.findByText(EMAIL_TAKEN)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Mở tài khoản này' })).not.toBeInTheDocument();
  });

  /** Fills the form, saves it, and gives the result dialog. */
  const create = async (): Promise<HTMLElement> => {
    await fill('Email', ' qc@mindra.vn ');
    await fill('Họ và tên', ' Trưởng bộ phận QC ');
    await fill('Số điện thoại', '0912 345 678');
    await save();
    return screen.findByRole('dialog', { name: 'Đã thêm tài khoản' });
  };

  it('creates the account and says so in a dialog, with the form gone (H04, H61)', async () => {
    const bodies = answerCreate();
    const { router, onClose } = renderForm();
    const result = await create();

    expect(bodies).toEqual([
      { email: 'qc@mindra.vn', name: 'Trưởng bộ phận QC', phone: '0912 345 678' },
    ]);
    const validUntil = formatValidUntil(createdUserFixture.validUntil);
    expect(validUntil).toMatch(/^\d{2}:00 0\d\/01\/2027$/);
    expect(result).toHaveTextContent(
      `Đã thêm tài khoản Trưởng bộ phận QC. Mật khẩu tạm đã gửi tới qc@mindra.vn, hạn dùng đến ${validUntil}`,
    );
    expect(screen.getAllByRole('dialog')).toEqual([result]);
    expect(hasUnsavedChanges()).toBe(false);
    expect(router.state.location.pathname).toBe('/');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('opens the roles of the new account on "Gán vai trò" (step 6, H61)', async () => {
    answerCreate();
    const { router } = renderForm();
    await create();
    await userEvent.click(screen.getByRole('button', { name: 'Gán vai trò' }));

    await waitFor(() =>
      expect(router.state.location).toMatchObject({
        pathname: `/system/users/${createdUserFixture.id}`,
        hash: '#company-roles',
        state: null,
      }),
    );
  });

  it('closes on "Đóng", without asking (step 6, H62)', async () => {
    answerCreate();
    const { router, onClose } = renderForm();
    await create();
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(router.state.location.pathname).toBe('/');
  });

  it('sends no phone number when the box is empty', async () => {
    const bodies = answerCreate();
    renderForm();
    await fill('Email', 'qc@mindra.vn');
    await fill('Họ và tên', 'Trưởng bộ phận QC');
    await save();

    await waitFor(() =>
      expect(bodies).toEqual([{ email: 'qc@mindra.vn', name: 'Trưởng bộ phận QC', phone: null }]),
    );
  });

  it('says the email could not be sent, here and on the account page (E07)', async () => {
    answerCreate(() => HttpResponse.json({ ...createdUserFixture, isMailed: false }));
    const { router } = renderForm();
    const text =
      'Đã thêm tài khoản Trưởng bộ phận QC. Chưa gửi được email mật khẩu tạm tới qc@mindra.vn. Hãy bấm Cấp mật khẩu tạm ở trang của người này';
    expect(await create()).toHaveTextContent(text);
    await userEvent.click(screen.getByRole('button', { name: 'Gán vai trò' }));

    await waitFor(() =>
      expect(router.state.location).toMatchObject({
        pathname: `/system/users/${createdUserFixture.id}`,
        hash: '',
        state: { userNotices: [{ tone: 'warning', text }] },
      }),
    );
  });

  it.each([
    ['no answer from the server of the app', () => HttpResponse.error()],
    [
      'no answer from the backend behind it',
      () => HttpResponse.json({ code: EApiErrorCode.UpstreamUnavailable }, { status: 502 }),
    ],
  ])(
    'says nothing was saved and keeps what was typed: %s (mục 6 dòng 17, R51)',
    async (_, reply) => {
      answerCreate(reply);
      renderForm();
      await fill('Email', 'qc@mindra.vn');
      await fill('Họ và tên', 'Trưởng bộ phận QC');
      await save();

      expect(await screen.findByText(NOT_SAVED)).toBeInTheDocument();
      expect(screen.getByLabelText('Email')).toHaveValue('qc@mindra.vn');
      expect(screen.getByLabelText('Họ và tên')).toHaveValue('Trưởng bộ phận QC');
    },
  );

  it('does not say so of a save that ran out of time: it may have been carried out', async () => {
    answerCreate(() =>
      HttpResponse.json({ code: EApiErrorCode.UpstreamUnavailable }, { status: 504 }),
    );
    renderForm();
    await fill('Email', 'qc@mindra.vn');
    await fill('Họ và tên', 'Trưởng bộ phận QC');
    await save();

    expect(await screen.findByText(/^Máy chủ phản hồi quá lâu/)).toBeInTheDocument();
    expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument();
  });

  it('says why a save failed for another reason, and stays on the form', async () => {
    answerCreate(() => HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }));
    const { router } = renderForm();
    await fill('Email', 'qc@mindra.vn');
    await fill('Họ và tên', 'Trưởng bộ phận QC');
    await save();

    expect(await screen.findByText('Đã có lỗi xảy ra. Vui lòng thử lại.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });
});
