import {
  EApiErrorCode,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  FOREIGN_BANK_CODE,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { OWN_UPLOAD_HEADER } from '@/lib';
import {
  bankFixture,
  myProfileFixture,
  payrollRequestRowFixture,
  renderWithProviders,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { MyProfile } from './my-profile';

import type { IMyProfile, IPayrollRequestRow, IProfilePersonalData } from '@finny/shared';

const ME = '*/api/backend/me';
const [blockFixture] = myProfileFixture.personalData as [IProfilePersonalData];
const SENT_TO_HR_HEAD =
  'Đã gửi đề nghị đổi tài khoản nhận lương của NV012. Người xác nhận là Trưởng bộ phận nhân sự';
const FOREIGN_BANK = 'Ngân hàng nước ngoài';
const ACCOUNT_NO_INVALID =
  'Số tài khoản chỉ gồm chữ không dấu và chữ số, tối đa 34 ký tự. Hãy nhập lại';
const PENDING = {
  id: 'req-1',
  kind: EPayrollRequestKind.Change,
  submittedAt: '2027-01-02T02:00:00.000Z',
  canWithdraw: true,
};

const makeFile = (name: string, bytes = 4): File =>
  new File([new Uint8Array(bytes)], name, { type: 'application/pdf' });

const refuse = (status: number, code: EApiErrorCode, extra: object = {}) =>
  HttpResponse.json({ code, message: code, ...extra }, { status });

const refuseField = (field: string, code: EApiErrorCode) =>
  refuse(400, EApiErrorCode.FieldsRejected, { fieldErrors: [{ field, code, mentions: [] }] });

/** Serves the page with one record; what `next` gives is served from the second read on. */
const renderBlock = async (
  block: Partial<IProfilePersonalData> = {},
  next: Partial<IProfilePersonalData> = block,
) => {
  const profileOf = (overrides: Partial<IProfilePersonalData>): IMyProfile => ({
    ...myProfileFixture,
    personalData: [{ ...blockFixture, ...overrides }],
  });
  const counter = { reads: 0 };
  server.use(
    http.get(`${ME}/profile`, () => {
      counter.reads += 1;
      return HttpResponse.json(profileOf(counter.reads === 1 ? block : next));
    }),
  );
  renderWithProviders(
    <MyProfile loading={<p>loading profile</p>} renderError={() => <p>profile failed</p>} />,
    { locale: 'vi', route: '/profile' },
  );
  await screen.findByRole('region', { name: 'Tại Mindra' });
  return counter;
};

const card = () => within(screen.getByRole('region', { name: 'Tại Mindra' }));
const buttonNames = (): string[] =>
  card()
    .getAllByRole('button')
    .map((button) => button.textContent);

/** Records what the three steps of sending receive: the file, the check, the request. */
const serveSending = (
  answers: { upload?: () => Response; check?: (body: unknown) => Response } = {},
) => {
  const calls = {
    uploads: 0,
    /** The header that lets the upload through without a working company. */
    ownUploads: [] as (string | null)[],
    checks: [] as unknown[],
    sent: [] as unknown[],
    passwords: [] as (string | null)[],
  };
  server.use(
    http.post(`${ME}/payroll-documents`, ({ request }) => {
      calls.uploads += 1;
      calls.ownUploads.push(request.headers.get(OWN_UPLOAD_HEADER));
      return (
        answers.upload?.() ??
        HttpResponse.json(
          { storedFileId: 'file-1', fileName: 'giay-to.pdf', byteSize: 4, duplicateOf: null },
          { status: 201 },
        )
      );
    }),
    http.post(`${ME}/payroll-requests/checks`, async ({ request }) => {
      const body = await request.json();
      calls.checks.push(body);
      return answers.check?.(body) ?? new HttpResponse(null, { status: 204 });
    }),
    http.post(`${ME}/payroll-requests`, async ({ request }) => {
      calls.sent.push(await request.json());
      calls.passwords.push(request.headers.get('x-confirm-password'));
      return HttpResponse.json(
        {
          request: {
            id: 'req-9',
            kind: EPayrollRequestKind.Change,
            submittedAt: '2027-01-02T02:00:00.000Z',
            submittedBy: 'Đặng Thu Trang',
            confirmerRole: 'HR_HEAD',
          },
          confirmer: { role: 'HR_HEAD', companyName: 'Mindra', isOtherCompany: false },
        },
        { status: 201 },
      );
    }),
  );
  return calls;
};

const openDialog = async (button = 'Đề nghị đổi') => {
  await userEvent.click(card().getByRole('button', { name: button }));
  return within(await screen.findByRole('dialog', { name: `${button} tài khoản nhận lương` }));
};

const fillAccount = async (dialog: ReturnType<typeof within>, accountNo = '1903456789012') => {
  await userEvent.click(dialog.getByRole('combobox', { name: 'Ngân hàng' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Vietcombank' }));
  await userEvent.type(dialog.getByLabelText('Số tài khoản'), accountNo);
  await userEvent.type(dialog.getByLabelText('Tên chủ tài khoản'), 'DANG THU TRANG');
};

const fillAll = async (dialog: ReturnType<typeof within>, file = makeFile('giay-to.pdf')) => {
  await fillAccount(dialog);
  await userEvent.type(dialog.getByLabelText('Lý do'), 'Đổi sang ngân hàng gần nhà');
  await userEvent.upload(dialog.getByLabelText('Giấy tờ ngân hàng'), file);
};

const send = async (dialog: ReturnType<typeof within>) =>
  userEvent.click(dialog.getByRole('button', { name: 'Gửi đề nghị' }));

const confirmPassword = async (password = 'Finny@2027') => {
  const asking = within(await screen.findByRole('dialog', { name: 'Xác nhận bằng mật khẩu' }));
  await userEvent.type(asking.getByLabelText('Mật khẩu hiện tại'), password);
  await userEvent.click(asking.getByRole('button', { name: 'Xác nhận' }));
};

beforeAll(stubModalDialogs);

describe('the payroll account block of "Hồ sơ của tôi" (UC 4.2 H1a, H1b)', () => {
  it('offers "Đề nghị đổi" and "Đề nghị bỏ" for a record with an account, and lists no request yet (H52, E57)', async () => {
    await renderBlock();

    expect(buttonNames()).toEqual(['Đề nghị đổi', 'Đề nghị bỏ']);
    expect(card().getByText('*********6543')).toBeInTheDocument();
    expect(await card().findByText('Hồ sơ chưa có đề nghị nào')).toBeInTheDocument();
    expect(card().queryByText(/hãy đưa giấy tờ ngân hàng cho bộ phận Nhân sự/)).toBeNull();
  });

  it('says how to ask and offers only "Đề nghị nhập" without an account (H53)', async () => {
    await renderBlock({ payrollAccount: null });

    expect(
      card().getByText(
        'Chưa có tài khoản nhận lương. Hãy bấm Đề nghị nhập và đính kèm giấy tờ ngân hàng',
      ),
    ).toBeInTheDocument();
    expect(buttonNames()).toEqual(['Đề nghị nhập']);
  });

  it.each([
    [EPayrollRequestKind.Add, 'nhập'],
    [EPayrollRequestKind.Change, 'đổi'],
    [EPayrollRequestKind.Remove, 'bỏ'],
  ])(
    'names a waiting %s request and its day, with only "Rút đề nghị" (Đ1a)',
    async (kind, word) => {
      await renderBlock({
        pendingRequest: { ...PENDING, kind },
        canSubmitPayrollRequest: false,
      });

      expect(
        card().getByText(
          `Đề nghị ${word} tài khoản nhận lương gửi ngày 02/01/2027 đang chờ xác nhận`,
        ),
      ).toBeInTheDocument();
      expect(buttonNames()).toEqual(['Rút đề nghị']);
    },
  );

  it('says why the latest request was rejected and offers to ask again (H57)', async () => {
    await renderBlock({
      lastRejectedRequest: {
        submittedAt: '2027-01-02T02:00:00.000Z',
        reason: 'Sai tên chủ tài khoản',
      },
    });

    expect(
      card().getByText(
        'Đề nghị ngày 02/01/2027 bị từ chối. Lý do: Sai tên chủ tài khoản. Hãy gửi lại đề nghị',
      ),
    ).toBeInTheDocument();
    expect(buttonNames()).toEqual(['Đề nghị đổi', 'Đề nghị bỏ']);
  });

  it('offers nothing while the company is inactive, the account still shown (H58)', async () => {
    await renderBlock({ isCompanyActive: false, canSubmitPayrollRequest: false });

    expect(
      card().getByText(
        'Mindra đang ngừng hoạt động nên chưa gửi được đề nghị. Hãy chờ pháp nhân hoạt động lại',
      ),
    ).toBeInTheDocument();
    expect(card().queryAllByRole('button')).toEqual([]);
    expect(card().getByText('*********6543')).toBeInTheDocument();
  });
});

describe('sending a payroll account request (UC 4.8, sending 1 to 2)', () => {
  it('uploads the document, checks, asks for the password last and says who confirms (H52)', async () => {
    const calls = serveSending();
    const counter = await renderBlock(
      {},
      { pendingRequest: PENDING, canSubmitPayrollRequest: false },
    );
    const dialog = await openDialog();

    expect(screen.getByText('NV012 · Mindra')).toBeInTheDocument();
    await fillAll(dialog);
    await userEvent.clear(dialog.getByLabelText('Số tài khoản'));
    await userEvent.type(dialog.getByLabelText('Số tài khoản'), '1903-4567 89012');
    await send(dialog);
    await confirmPassword();

    expect(await screen.findByText(SENT_TO_HR_HEAD)).toBeInTheDocument();
    const body = {
      employeeId: 'emp-12',
      kind: EPayrollRequestKind.Change,
      bankId: 'bk-1',
      accountNo: '1903-4567 89012',
      holder: 'DANG THU TRANG',
      reason: 'Đổi sang ngân hàng gần nhà',
      documentId: 'file-1',
      acknowledged: [],
    };
    expect(calls).toEqual({
      uploads: 1,
      ownUploads: ['1'],
      checks: [body],
      sent: [body],
      passwords: [encodeURIComponent('Finny@2027')],
    });
    expect(screen.queryByRole('dialog', { name: 'Đề nghị đổi tài khoản nhận lương' })).toBeNull();
    // The page reads the record again: the request now waits.
    await waitFor(() => expect(buttonNames()).toEqual(['Rút đề nghị']));
    expect(counter.reads).toBe(2);
  });

  it.each(['1', 'minhan6868', `MINHAN6868${'1'.repeat(24)}`])(
    'takes the account number %s (TASK-1483, E130)',
    async (value) => {
      serveSending();
      await renderBlock();
      const dialog = await openDialog();

      await fillAll(dialog);
      await userEvent.clear(dialog.getByLabelText('Số tài khoản'));
      await userEvent.type(dialog.getByLabelText('Số tài khoản'), value);
      await send(dialog);

      expect(await screen.findByRole('dialog', { name: 'Xác nhận bằng mật khẩu' })).toBeVisible();
    },
  );

  it('lets a phone type letters in the account number (TASK-1483)', async () => {
    await renderBlock();
    const dialog = await openDialog();

    expect(dialog.getByLabelText('Số tài khoản')).not.toHaveAttribute('inputmode', 'numeric');
  });

  it('asks only for a reason and the document to remove the account (H54)', async () => {
    const calls = serveSending();
    await renderBlock();
    const dialog = await openDialog('Đề nghị bỏ');

    expect(dialog.queryByRole('combobox', { name: 'Ngân hàng' })).toBeNull();
    expect(dialog.queryByLabelText('Số tài khoản')).toBeNull();
    expect(dialog.queryByLabelText('Tên chủ tài khoản')).toBeNull();
    await userEvent.type(dialog.getByLabelText('Lý do'), 'Đã đóng tài khoản');
    await userEvent.upload(dialog.getByLabelText('Giấy tờ ngân hàng'), makeFile('dong-tk.png'));
    await send(dialog);
    await confirmPassword();

    await waitFor(() => expect(calls.sent).toHaveLength(1));
    expect(calls.sent[0]).toMatchObject({
      kind: EPayrollRequestKind.Remove,
      bankId: null,
      accountNo: null,
      holder: null,
      reason: 'Đã đóng tài khoản',
    });
  });

  it('shows the account in use, masked, above the form that removes it (TASK-1486, H135)', async () => {
    await renderBlock();
    const dialog = await openDialog('Đề nghị bỏ');

    const inUse = within(dialog.getByRole('group', { name: 'Tài khoản nhận lương đang dùng' }));
    expect(inUse.getByText('Vietcombank')).toBeVisible();
    expect(inUse.getByText('*********6543')).toBeVisible();
    expect(inUse.getByText(blockFixture.payrollAccount?.holder ?? '')).toBeVisible();
    expect(dialog.getAllByRole('textbox')).toEqual([dialog.getByLabelText('Lý do')]);
  });

  it('cuts a holder name pasted over 255 characters and says so under the box (TASK-1488, E133)', async () => {
    await renderBlock();
    const dialog = await openDialog();
    const holder = dialog.getByLabelText('Tên chủ tài khoản');
    const note = 'Tên chủ tài khoản tối đa 255 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại';

    await userEvent.click(holder);
    await userEvent.paste('A'.repeat(255));
    expect(dialog.queryByText(note)).toBeNull();
    await userEvent.clear(holder);
    await userEvent.paste(`${'A'.repeat(255)}B`);

    expect(holder).toHaveValue('A'.repeat(255));
    expect(dialog.getByText(note)).toBeVisible();
  });

  it('offers the banks of the catalogue without "Ngân hàng nước ngoài" (TASK-1491, H136)', async () => {
    server.use(
      http.get('*/api/backend/banks', () =>
        HttpResponse.json([
          bankFixture,
          { ...bankFixture, id: 'bk-foreign', code: FOREIGN_BANK_CODE, shortName: FOREIGN_BANK },
        ]),
      ),
    );
    await renderBlock();
    const dialog = await openDialog();

    await userEvent.click(dialog.getByRole('combobox', { name: 'Ngân hàng' }));

    expect(await screen.findByRole('option', { name: 'Vietcombank' })).toBeVisible();
    expect(screen.queryByRole('option', { name: FOREIGN_BANK })).toBeNull();
  });

  it.each([
    ['Đề nghị nhập', EPayrollRequestKind.Add, 'TASK-1485, H130'],
    ['Đề nghị bỏ', EPayrollRequestKind.Remove, 'TASK-1487, H131'],
  ])(
    'sends "%s" without a bank document, nothing uploaded (%s, %s)',
    async (button, kind, _case) => {
      const calls = serveSending();
      await renderBlock(kind === EPayrollRequestKind.Add ? { payrollAccount: null } : {});
      const dialog = await openDialog(button);

      if (kind === EPayrollRequestKind.Add) await fillAccount(dialog);
      await userEvent.type(dialog.getByLabelText('Lý do'), 'Đổi ngân hàng nhận lương');
      await send(dialog);
      await confirmPassword();

      expect(await screen.findByText(/^Đã gửi đề nghị/)).toBeInTheDocument();
      expect(calls).toMatchObject({
        uploads: 0,
        checks: [{ kind, documentId: null }],
        sent: [{ kind, documentId: null }],
      });
    },
  );

  it('marks every missing field at once and sends nothing, the password not asked (R42, R44)', async () => {
    const calls = serveSending();
    await renderBlock();
    const dialog = await openDialog();

    await userEvent.type(dialog.getByLabelText('Lý do'), '   ');
    await send(dialog);

    expect(await dialog.findByText('Chưa nhập Số tài khoản. Hãy nhập Số tài khoản')).toBeVisible();
    expect(dialog.getByText('Chưa nhập Ngân hàng. Hãy nhập Ngân hàng')).toBeVisible();
    expect(
      dialog.getByText('Chưa nhập Tên chủ tài khoản. Hãy nhập Tên chủ tài khoản'),
    ).toBeVisible();
    expect(dialog.getByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeVisible();
    // Đ2h: a request without its document goes, so nothing is said of it here.
    expect(dialog.getByLabelText('Giấy tờ ngân hàng')).not.toHaveAttribute('aria-invalid');
    expect(dialog.getByLabelText('Số tài khoản')).toBeInvalid();
    expect(calls).toMatchObject({ uploads: 0, checks: [], sent: [] });
    expect(screen.queryByRole('dialog', { name: 'Xác nhận bằng mật khẩu' })).toBeNull();
  });

  it.each([
    ['- - -', 'Chưa nhập Số tài khoản. Hãy nhập Số tài khoản'],
    [`MINHAN6868${'1'.repeat(25)}`, ACCOUNT_NO_INVALID],
    ['MINHÂN6868', ACCOUNT_NO_INVALID],
    ['1234#5678', ACCOUNT_NO_INVALID],
  ])(
    'refuses the account number "%s" before anything is uploaded (R43, R45, R130)',
    async (value, sentence) => {
      const calls = serveSending();
      await renderBlock();
      const dialog = await openDialog();

      await fillAll(dialog);
      await userEvent.clear(dialog.getByLabelText('Số tài khoản'));
      await userEvent.type(dialog.getByLabelText('Số tài khoản'), value);
      await send(dialog);

      expect(await dialog.findByText(sentence)).toBeVisible();
      expect(calls.uploads).toBe(0);
    },
  );

  it.each([
    [
      'a file over 20 MB',
      Object.defineProperty(makeFile('Giay-xac-nhan-TK.pdf'), 'size', {
        value: 20 * 1024 * 1024 + 1,
      }),
      'Tệp Giay-xac-nhan-TK.pdf lớn hơn 20 MB. Hãy giảm dung lượng hoặc chọn tệp khác',
    ],
    [
      'a .docx file',
      makeFile('giay-to.docx'),
      'Tệp giấy tờ ngân hàng không hợp lệ. Hãy tải lên tệp PDF hoặc ảnh',
    ],
  ])('does not take %s, the rest of the form kept (R48, R49)', async (_name, file, sentence) => {
    const calls = serveSending();
    await renderBlock();
    const dialog = await openDialog();

    await fillAccount(dialog);
    await userEvent.upload(dialog.getByLabelText('Giấy tờ ngân hàng'), file, {
      applyAccept: false,
    });

    expect(await dialog.findByText(sentence)).toBeVisible();
    expect(dialog.getByLabelText('Số tài khoản')).toHaveValue('1903456789012');
    expect(dialog.queryByText(file.name)).toBeNull();
    expect(calls.uploads).toBe(0);
  });

  it.each([
    [
      'a file whose content is not what its name says (R50)',
      () => refuseField('file', EApiErrorCode.BankDocumentInvalid),
      'Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác',
    ],
    [
      'a file the store could not keep (R51)',
      () => refuse(503, EApiErrorCode.UploadFileNotStored),
      'Tải tệp không thành công. Hãy thử lại',
    ],
  ])('says so for %s and sends no request', async (_name, upload, sentence) => {
    const calls = serveSending({ upload });
    await renderBlock();
    const dialog = await openDialog();

    await fillAll(dialog);
    await send(dialog);

    expect(await dialog.findByText(sentence)).toBeVisible();
    expect(dialog.getByLabelText('Lý do')).toHaveValue('Đổi sang ngân hàng gần nhà');
    expect(calls).toMatchObject({ uploads: 1, checks: [], sent: [] });
  });

  it('offers "Tải lại" when the upload lost the connection, and never sends the file again by itself (R51)', async () => {
    const calls = serveSending({ upload: () => HttpResponse.error() });
    await renderBlock();
    const dialog = await openDialog();

    await fillAll(dialog);
    await send(dialog);

    expect(
      await dialog.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
    ).toBeVisible();
    expect(dialog.getByRole('button', { name: 'Tải lại' })).toBeVisible();
    expect(calls).toMatchObject({ uploads: 1, checks: [], sent: [] });
  });

  it('uploads the document once, however often the request is sent again', async () => {
    let checks = 0;
    const calls = serveSending({
      check: () => {
        checks += 1;
        return checks === 1
          ? refuseField('accountNo', EApiErrorCode.PayrollAccountUnchanged)
          : new HttpResponse(null, { status: 204 });
      },
    });
    await renderBlock();
    const dialog = await openDialog();

    await fillAll(dialog);
    await send(dialog);
    // R46, Đ2c.
    expect(
      await dialog.findByText(
        'Tài khoản nhận lương mới trùng tài khoản nhận lương đang dùng. Hãy kiểm tra lại',
      ),
    ).toBeVisible();
    await userEvent.type(dialog.getByLabelText('Tên chủ tài khoản'), ' A');
    await send(dialog);
    await confirmPassword();

    expect(await screen.findByText(SENT_TO_HR_HEAD)).toBeInTheDocument();
    expect(calls.uploads).toBe(1);
  });

  it.each([
    [
      EApiErrorCode.PayrollAccountInUse,
      ['NV004', 'Mindra'],
      'Số tài khoản này đang là tài khoản nhận lương của NV004 tại Mindra. Hãy kiểm tra lại trước khi gửi',
    ],
    [
      EApiErrorCode.PayrollAccountInUse,
      [],
      'Số tài khoản này đang là tài khoản nhận lương của một hồ sơ khác. Hãy kiểm tra lại trước khi gửi',
    ],
    [
      EApiErrorCode.PayrollAccountPending,
      ['NV004', 'Mindra'],
      'Số tài khoản này đang chờ xác nhận cho NV004 tại Mindra. Hãy kiểm tra lại trước khi gửi',
    ],
    [
      EApiErrorCode.PayrollAccountPending,
      [],
      'Số tài khoản này đang chờ xác nhận cho một hồ sơ khác. Hãy kiểm tra lại trước khi gửi',
    ],
  ])(
    'warns of a number another record has (%s, %j) and sends on "Vẫn gửi" (Đ2f, Đ2g, E51, E52, E54)',
    async (code, mentions, sentence) => {
      const calls = serveSending({
        check: (body) =>
          (body as { acknowledged: string[] }).acknowledged.includes(code)
            ? new HttpResponse(null, { status: 204 })
            : refuse(409, code, { mentions }),
      });
      await renderBlock();
      const dialog = await openDialog();

      await fillAll(dialog);
      await send(dialog);

      expect(await dialog.findByText(sentence)).toBeVisible();
      expect(screen.queryByRole('dialog', { name: 'Xác nhận bằng mật khẩu' })).toBeNull();
      await userEvent.click(dialog.getByRole('button', { name: 'Vẫn gửi' }));
      await confirmPassword();

      expect(await screen.findByText(SENT_TO_HR_HEAD)).toBeInTheDocument();
      expect(calls.sent[0]).toMatchObject({ acknowledged: [code] });
      expect(calls.uploads).toBe(1);
    },
  );

  it('goes back to the form on "Sửa lại", nothing sent', async () => {
    const calls = serveSending({
      check: () => refuse(409, EApiErrorCode.PayrollAccountInUse, { mentions: [] }),
    });
    await renderBlock();
    const dialog = await openDialog();

    await fillAll(dialog);
    await send(dialog);
    await userEvent.click(await dialog.findByRole('button', { name: 'Sửa lại' }));

    expect(dialog.queryByText(/đang là tài khoản nhận lương của/)).toBeNull();
    expect(dialog.getByRole('button', { name: 'Gửi đề nghị' })).toBeVisible();
    expect(dialog.getByLabelText('Số tài khoản')).toHaveValue('1903456789012');
    expect(calls.sent).toEqual([]);
  });

  it.each([
    [
      EApiErrorCode.PayrollRequestPending,
      'Hồ sơ đã có một đề nghị đang chờ xác nhận. Hãy chờ kết quả hoặc rút đề nghị đó',
    ],
    [
      EApiErrorCode.CompanyInactive,
      'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    ],
  ])(
    'says why the check refused the request (%s) without asking for the password (Đ2e, H58)',
    async (code, sentence) => {
      serveSending({ check: () => refuse(409, code) });
      await renderBlock();
      const dialog = await openDialog();

      await fillAll(dialog);
      await send(dialog);

      expect(await dialog.findByText(sentence)).toBeVisible();
      expect(screen.queryByRole('dialog', { name: 'Xác nhận bằng mật khẩu' })).toBeNull();
    },
  );

  it.each([
    ['kind', EApiErrorCode.PayrollRequestKindMismatch],
    ['bankId', EApiErrorCode.BankNotInCatalogue],
  ])(
    'says the request failed, in words, for a refusal of %s the form has no sentence for',
    async (field, code) => {
      serveSending({ check: () => refuseField(field, code) });
      await renderBlock();
      const dialog = await openDialog();

      await fillAll(dialog);
      await send(dialog);

      expect(await dialog.findByText('Đã có lỗi xảy ra. Vui lòng thử lại.')).toBeVisible();
      expect(dialog.queryByText(/^error\./)).toBeNull();
    },
  );

  it('keeps the form when the password is wrong or the question is closed (R54)', async () => {
    const calls = serveSending();
    server.use(
      http.post(`${ME}/payroll-requests`, () =>
        refuse(403, EApiErrorCode.PasswordConfirmationWrong),
      ),
    );
    await renderBlock();
    const dialog = await openDialog();

    await fillAll(dialog);
    await send(dialog);
    await confirmPassword('sai');

    const asking = within(screen.getByRole('dialog', { name: 'Xác nhận bằng mật khẩu' }));
    expect(
      await asking.findByText('Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn'),
    ).toBeVisible();
    await userEvent.click(asking.getByRole('button', { name: 'Đóng' }));

    expect(screen.queryByRole('dialog', { name: 'Xác nhận bằng mật khẩu' })).toBeNull();
    expect(dialog.getByLabelText('Số tài khoản')).toHaveValue('1903456789012');
    expect(dialog.getByText('giay-to.pdf')).toBeVisible();
    expect(dialog.queryByText(/Mật khẩu không đúng/)).toBeNull();
    expect(calls.uploads).toBe(1);
  });
});

describe('withdrawing a request (UC 4.8, sending 3)', () => {
  const pending = { pendingRequest: PENDING, canSubmitPayrollRequest: false };

  const serveWithdraw = (
    respond: () => Response = () => new HttpResponse(null, { status: 204 }),
  ) => {
    const ids: string[] = [];
    server.use(
      http.post<{ id: string }>(`${ME}/payroll-requests/:id/withdraw`, ({ params }) => {
        ids.push(params.id);
        return respond();
      }),
    );
    return ids;
  };

  const askToWithdraw = async () => {
    await userEvent.click(card().getByRole('button', { name: 'Rút đề nghị' }));
    return within(await screen.findByRole('dialog', { name: 'Rút đề nghị' }));
  };

  it('asks first, naming the record and the kind; "Không" changes nothing (H55)', async () => {
    const ids = serveWithdraw();
    await renderBlock(pending);
    const question = await askToWithdraw();

    expect(
      question.getByText(
        'Rút đề nghị đổi tài khoản nhận lương của NV012? Người xác nhận sẽ không còn thấy đề nghị này',
      ),
    ).toBeVisible();
    await userEvent.click(question.getByRole('button', { name: 'Không' }));

    expect(screen.queryByRole('dialog', { name: 'Rút đề nghị' })).toBeNull();
    expect(ids).toEqual([]);
  });

  it('withdraws, says so and offers the requests again (H55)', async () => {
    const ids = serveWithdraw();
    const counter = await renderBlock(pending, {});
    const question = await askToWithdraw();

    await userEvent.click(question.getByRole('button', { name: 'Rút đề nghị' }));

    expect(
      await screen.findByText('Đã rút đề nghị đổi tài khoản nhận lương của NV012'),
    ).toBeInTheDocument();
    expect(ids).toEqual(['req-1']);
    await waitFor(() => expect(buttonNames()).toEqual(['Đề nghị đổi', 'Đề nghị bỏ']));
    expect(counter.reads).toBe(2);
  });

  it.each([
    [
      EApiErrorCode.PayrollRequestClosed,
      'Đề nghị không còn chờ xác nhận. Hãy tải lại trang để xem kết quả',
    ],
    [
      EApiErrorCode.CompanyInactive,
      'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    ],
  ])('says why the request was not withdrawn (%s) (R53, E61)', async (code, sentence) => {
    serveWithdraw(() => refuse(409, code));
    await renderBlock(pending);
    const question = await askToWithdraw();

    await userEvent.click(question.getByRole('button', { name: 'Rút đề nghị' }));

    expect(await question.findByText(sentence)).toBeVisible();
  });
});

describe('the requests of the record on "Hồ sơ của tôi" (Bảng 3.8, sending 5)', () => {
  const rejected: IPayrollRequestRow = {
    ...payrollRequestRowFixture,
    id: 'req-2',
    status: EPayrollRequestStatus.Rejected,
    decidedBy: 'Vũ Thị Hạnh',
    decidedAt: '2027-01-12T03:00:00.000Z',
    rejectReason: 'Sai tên chủ tài khoản',
    canOpenDocument: false,
  };

  const serveRequests = () => {
    const queries: string[] = [];
    server.use(
      http.get(`${ME}/payroll-requests`, ({ request }) => {
        const { searchParams } = new URL(request.url);
        queries.push(searchParams.toString());
        return HttpResponse.json(
          searchParams.get('status') ? [rejected] : [payrollRequestRowFixture, rejected],
        );
      }),
    );
    return queries;
  };

  it('lists every request with the columns of Bảng 3.8, and filters by status (H56)', async () => {
    const queries = serveRequests();
    await renderBlock();

    const table = within(await card().findByRole('table'));
    expect(table.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Ngày gửi',
      'Người gửi',
      'Loại',
      'Số tài khoản mới',
      'Trạng thái',
      'Người quyết định',
      'Ngày quyết định',
      'Lý do từ chối',
      'Giấy tờ ngân hàng',
    ]);
    const [, first, second] = table.getAllByRole('row').map((row) => row.textContent);
    expect(first).toBe(
      '11/01/2027Đặng Thu TrangĐổi*********9012Chờ xác nhậnGiay-xac-nhan-TK.pdfMở',
    );
    expect(second).toBe(
      '11/01/2027Đặng Thu TrangĐổi*********9012Từ chốiVũ Thị Hạnh12/01/2027Sai tên chủ tài khoảnGiay-xac-nhan-TK.pdf',
    );

    await userEvent.click(card().getByRole('combobox', { name: 'Trạng thái' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Trạng thái: Từ chối' }));

    await waitFor(() =>
      expect(within(card().getByRole('table')).getAllByRole('row')).toHaveLength(2),
    );
    expect(queries).toEqual(['employeeId=emp-12', 'employeeId=emp-12&status=REJECTED']);
  });

  it('marks a request without a document "Thiếu tệp" and filters by it (TASK-1489, H132, E132)', async () => {
    const missing = {
      ...payrollRequestRowFixture,
      id: 'req-3',
      documentName: null,
      canOpenDocument: false,
      isMissingFile: true,
    };
    const queries: string[] = [];
    server.use(
      http.get(`${ME}/payroll-requests`, ({ request }) => {
        const { searchParams } = new URL(request.url);
        queries.push(searchParams.toString());
        if (searchParams.get('status')) return HttpResponse.json([]);
        return HttpResponse.json(
          searchParams.has('isMissingFile') ? [missing] : [missing, payrollRequestRowFixture],
        );
      }),
    );
    await renderBlock();
    const readRows = () =>
      within(card().getByRole('table'))
        .getAllByRole('row')
        .slice(1)
        .map((row) => within(row).getAllByRole('cell').at(-1)?.textContent);

    await card().findByRole('table');
    expect(readRows()).toEqual(['Thiếu tệp', 'Giay-xac-nhan-TK.pdfMở']);
    await userEvent.click(card().getByRole('checkbox', { name: 'Thiếu tệp' }));
    await waitFor(() => expect(readRows()).toEqual(['Thiếu tệp']));
    await userEvent.click(card().getByRole('combobox', { name: 'Trạng thái' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Trạng thái: Từ chối' }));

    expect(await card().findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
    expect(queries).toEqual([
      'employeeId=emp-12',
      'employeeId=emp-12&isMissingFile=true',
      'employeeId=emp-12&status=REJECTED&isMissingFile=true',
    ]);
  });

  it('opens the document of a request with "Mở" (H56)', async () => {
    serveRequests();
    const opened: string[] = [];
    server.use(
      http.get<{ id: string }>('*/api/backend/payroll-requests/:id/document', ({ params }) => {
        opened.push(params.id);
        return new HttpResponse(new Uint8Array([37, 80, 68, 70]), {
          headers: { 'content-type': 'application/pdf' },
        });
      }),
    );
    const tab = { location: { assign: vi.fn() }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    await renderBlock();

    await userEvent.click(await card().findByRole('button', { name: 'Mở Giay-xac-nhan-TK.pdf' }));

    await waitFor(() => expect(tab.location.assign).toHaveBeenCalledTimes(1));
    expect(opened).toEqual(['req-1']);
  });
});
