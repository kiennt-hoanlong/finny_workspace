import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPayrollImportAccount,
  EPermissionAction,
  PAYROLL_IMPORT_ACCOUNTS,
  PAYROLL_IMPORT_MAX_FILE_BYTES,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import {
  accountingOverviewFixture,
  makeAccount,
  mindraFixture,
  payrollAccountFixtures,
  payrollAccountIdFixtures,
  payrollImportFixture,
  payrollImportNobodyDetailFixture,
  payrollImportRefusalFixtures,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  toPayrollImport,
} from '@/test-utils';

import { PayrollImportsPage } from './payroll-imports-page';

import type { IAccountView } from '@finny/shared';

const IMPORTS_URL = '*/payroll-imports';
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** "Tám ô tài khoản" in the order of the dialog, each with the account it starts with. */
const ACCOUNT_BOXES = [
  ['Tài khoản lương phải trả', '3341 · Phải trả công nhân viên'],
  ['Tài khoản BHXH', '3383 · Bảo hiểm xã hội'],
  ['Tài khoản BHYT', '3384 · Bảo hiểm y tế'],
  ['Tài khoản BHTN', '3386 · Bảo hiểm thất nghiệp'],
  ['Tài khoản kinh phí công đoàn', '3382 · Kinh phí công đoàn'],
  ['Tài khoản thuế thu nhập cá nhân', '3335 · Thuế thu nhập cá nhân'],
  ['Tài khoản tạm ứng', '141 · Tạm ứng'],
  ['Tài khoản khoản trừ khác', '1388 · Phải thu khác'],
] as const;

const payrollFile = (name = 'bang-luong-09-2026.xlsx', type = XLSX_TYPE) =>
  new File(['PK'], name, { type });

const serveAccounts = (accounts: IAccountView[]): void =>
  server.use(http.get('*/accounts', () => HttpResponse.json(accounts)));

/** 3383 was divided: 33831 under it takes the entries. */
const serveDividedInsurance = (): void => {
  const [insurance] = payrollAccountFixtures.filter(({ code }) => code === '3383');
  serveAccounts([
    ...payrollAccountFixtures.filter(({ code }) => code !== '3383'),
    // The chart lists the parent of what it finds: it takes no entry itself.
    { ...makeAccount(insurance), isPostable: false },
    makeAccount({ id: 'acc-33831', code: '33831', name: 'Bảo hiểm xã hội phải nộp' }),
  ]);
};

const refuseUploadWith = ({ status, body }: { status: number; body: object }): void =>
  server.use(http.post(IMPORTS_URL, () => HttpResponse.json(body, { status })));

/** The page as someone who may take a file in sees it, once the imports are on screen. */
const renderPageSignedIn = async () => {
  const cells = [EPermissionAction.View, EPermissionAction.Create].map((action) =>
    composePermissionCode(EAuditModule.Fin13, action),
  );
  signInWith(cells, mindraFixture);
  const view = renderWithProviders(<PayrollImportsPage />, { locale: 'vi' });
  await screen.findByRole('button', { name: 'Nhập bảng lương' });
  return view;
};

/** Opens the dialog and waits for the accounts its boxes are filled in with. */
const openDialog = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Nhập bảng lương' }));
  // Until they are read another dialog stands in its place, under the same name.
  await screen.findByRole('textbox', { name: 'Tháng lương' });
  const element = screen.getByRole('dialog', { name: 'Nhập bảng lương' });
  const dialog = within(element);
  return {
    ...dialog,
    element,
    month: () => dialog.getByRole('textbox', { name: 'Tháng lương' }),
    file: () => dialog.getByLabelText(/^Tệp Excel/),
    account: (name: string) => dialog.getByRole('combobox', { name }),
    send: () => dialog.getByRole('button', { name: 'Nhập' }),
  };
};

/** Fills the dialog in and presses "Nhập". */
const importPayroll = async (month = '09/2026', file = payrollFile()) => {
  const dialog = await openDialog();
  await userEvent.type(dialog.month(), month);
  await userEvent.upload(dialog.file(), file);
  await userEvent.click(dialog.send());
  return dialog;
};

/** Answers the question about losing what was typed (MSG-CHUNG-37). */
const answerLeave = async (answer: 'Ở lại' | 'Vẫn rời đi'): Promise<void> => {
  const question = await screen.findByRole('dialog', {
    name: 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?',
  });
  await userEvent.click(within(question).getByRole('button', { name: answer }));
};

/** Keeps the body of the upload; `answer` is what it gets. */
const recordUpload = (answer: object = payrollImportFixture) => {
  const sent = { body: '' };
  server.use(
    http.post(IMPORTS_URL, async ({ request }) => {
      sent.body = await request.text();
      return HttpResponse.json(answer, { status: 201 });
    }),
  );
  return sent;
};

describe('the "Nhập bảng lương" dialog', () => {
  beforeAll(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });
  beforeEach(() => serveAccounts(payrollAccountFixtures));
  afterEach(() => vi.restoreAllMocks());

  it('draws the dialog of the design with the eight accounts under it (Figma 1665:235168)', async () => {
    await renderPageSignedIn();
    const dialog = await openDialog();

    expect(dialog.element).toHaveAccessibleDescription(
      'Chọn tháng lương rồi chọn tệp Excel theo mẫu của Finny',
    );
    expect(dialog.month()).toBeRequired();
    expect(dialog.file()).toBeRequired();
    expect(dialog.getByText('Chọn tệp .xlsx')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Tải mẫu tệp' })).toBeInTheDocument();
    const accounts = dialog.getByRole('group', { name: 'Tài khoản của bút toán lương' });
    const boxes = within(accounts).getAllByRole('combobox');
    expect(boxes).toHaveLength(ACCOUNT_BOXES.length);
    ACCOUNT_BOXES.forEach(([name, account], index) => {
      expect(boxes[index]).toHaveAccessibleName(name);
      expect(boxes[index]).toHaveValue(account);
      expect(boxes[index]).toBeRequired();
    });
    expect(dialog.send()).toBeEnabled();

    await userEvent.click(dialog.getByRole('button', { name: 'Hủy' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('fills the accounts in again each time it opens', async () => {
    await renderPageSignedIn();
    const dialog = await openDialog();

    await userEvent.clear(dialog.account('Tài khoản tạm ứng'));
    await userEvent.tab();
    expect(dialog.account('Tài khoản tạm ứng')).toHaveValue('');
    await userEvent.click(dialog.getByRole('button', { name: 'Hủy' }));
    await answerLeave('Vẫn rời đi');

    const reopened = await openDialog();
    expect(reopened.account('Tài khoản tạm ứng')).toHaveValue('141 · Tạm ứng');
  });

  it('asks before what was typed is lost, on Esc as on "Hủy"', async () => {
    await renderPageSignedIn();
    const dialog = await openDialog();
    await userEvent.type(dialog.month(), '09/2026');

    await userEvent.keyboard('{Escape}');
    await answerLeave('Ở lại');

    expect(dialog.month()).toHaveValue('09/2026');
    await userEvent.click(dialog.getByRole('button', { name: 'Hủy' }));
    await answerLeave('Vẫn rời đi');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks about a file chosen alone', async () => {
    await renderPageSignedIn();
    const dialog = await openDialog();
    await userEvent.upload(dialog.file(), payrollFile());

    await userEvent.click(dialog.getByRole('button', { name: 'Hủy' }));
    await answerLeave('Ở lại');

    expect(dialog.getByText('bang-luong-09-2026.xlsx')).toBeInTheDocument();
  });

  it('stays, with what was typed, while the page behind it cannot be read again', async () => {
    const { queryClient } = await renderPageSignedIn();
    const dialog = await openDialog();
    await userEvent.type(dialog.month(), '09/2026');
    const fail = () => HttpResponse.json({ code: EApiErrorCode.Internal }, { status: 500 });
    server.use(http.get(IMPORTS_URL, fail), http.get('*/accounting/overview', fail));

    await act(async () => queryClient.invalidateQueries());

    expect(dialog.element).toBeInTheDocument();
    expect(dialog.month()).toHaveValue('09/2026');
  });

  it.each([
    [
      'the server failed',
      () =>
        HttpResponse.json({ code: EApiErrorCode.Internal, requestId: 'req-4f2a' }, { status: 500 }),
      'Hệ thống gặp lỗi, mã tra cứu req-4f2a. Hãy thử lại hoặc gửi mã này cho quản trị viên',
    ],
    [
      'they are not for this user to see',
      () => HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    ],
    [
      'the connection was lost (MSG-CHUNG-35)',
      () => HttpResponse.error(),
      'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
    ],
  ])(
    'says why the accounts could not be read when %s, and draws its boxes once they are',
    async (_case, refuse, sentence) => {
      let reads = 0;
      let answer: () => Response = refuse;
      server.use(
        http.get('*/accounts', () => {
          reads += 1;
          return answer();
        }),
      );
      await renderPageSignedIn();

      await userEvent.click(screen.getByRole('button', { name: 'Nhập bảng lương' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(sentence);
      const waiting = within(screen.getByRole('dialog', { name: 'Nhập bảng lương' }));
      expect(waiting.queryByRole('textbox')).not.toBeInTheDocument();
      expect(waiting.queryByRole('combobox')).not.toBeInTheDocument();
      // A box on screen would read them again, fail, go, come back and read them again.
      expect(reads).toBe(1);

      answer = () => HttpResponse.json(payrollAccountFixtures);
      await userEvent.click(waiting.getByRole('button', { name: 'Tải lại' }));

      expect(await screen.findByRole('combobox', { name: 'Tài khoản BHXH' })).toHaveValue(
        '3383 · Bảo hiểm xã hội',
      );
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('closes while the accounts cannot be read, and reads them when it opens again', async () => {
    server.use(http.get('*/accounts', () => HttpResponse.error(), { once: true }));
    await renderPageSignedIn();
    await userEvent.click(screen.getByRole('button', { name: 'Nhập bảng lương' }));
    await screen.findByRole('alert');

    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const dialog = await openDialog();
    expect(dialog.account('Tài khoản BHXH')).toHaveValue('3383 · Bảo hiểm xã hội');
  });

  it('leaves the box of a divided account empty, for the one under it to be chosen (S3)', async () => {
    serveDividedInsurance();
    const sent = recordUpload();
    const { router } = await renderPageSignedIn();

    const dialog = await importPayroll();

    const box = dialog.account('Tài khoản BHXH');
    await waitFor(() => expect(box).toBeInvalid());
    expect(box).toHaveValue('');
    expect(box).toHaveAccessibleDescription('Chưa chọn Tài khoản BHXH. Hãy chọn Tài khoản BHXH');
    expect(sent.body).toBe('');

    await userEvent.type(box, '3383');
    await userEvent.click(await screen.findByRole('option', { name: /33831/ }));
    expect(box).toHaveValue('33831 · Bảo hiểm xã hội phải nộp');
    await waitFor(() => expect(box).toBeValid());
    await userEvent.click(dialog.send());

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/ledger/payroll-imports/pi-2026-09'),
    );
    const accounts = {
      ...payrollAccountIdFixtures,
      [EPayrollImportAccount.SocialInsurance]: 'acc-33831',
    };
    PAYROLL_IMPORT_ACCOUNTS.forEach((field) => {
      expect(sent.body).toMatch(new RegExp(`name="${field}"\\s+${accounts[field]}\\s`));
    });
  });

  it('tells a month out of the catch-up range at its box and holds "Nhập" (Figma 1665:235279)', async () => {
    const sent = recordUpload();
    await renderPageSignedIn();
    const dialog = await openDialog();

    await userEvent.type(dialog.month(), '2/2027');
    await userEvent.upload(dialog.file(), payrollFile());

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Tháng lương 02/2027 nằm ngoài khoảng nhập bù, từ 07/2025 tới 12/2026. Từ 01/2027 hãy lập bút toán lương ở Thêm bút toán',
    );
    expect(dialog.month()).toBeInvalid();
    expect(dialog.month()).toHaveAccessibleDescription(
      /^Tháng lương 02\/2027 nằm ngoài khoảng nhập bù/,
    );
    expect(dialog.send()).toBeDisabled();
    expect(dialog.getByText('bang-luong-09-2026.xlsx')).toBeInTheDocument();

    await userEvent.clear(dialog.month());
    await userEvent.type(dialog.month(), '12/2026');

    expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
    expect(dialog.send()).toBeEnabled();
    expect(sent.body).toBe('');
  });

  it('asks for the month and the file, and for a month it can read', async () => {
    await renderPageSignedIn();
    const dialog = await openDialog();

    await userEvent.click(dialog.send());

    expect(
      await dialog.findByText('Chưa chọn Tháng lương. Hãy chọn Tháng lương'),
    ).toBeInTheDocument();
    expect(dialog.getByText('Chưa chọn Tệp Excel. Hãy chọn Tệp Excel')).toBeInTheDocument();

    await userEvent.type(dialog.month(), '2026');

    expect(
      await dialog.findByText('Tháng lương viết theo dạng mm/yyyy, ví dụ 09/2026'),
    ).toBeInTheDocument();
  });

  it('takes the file of a month in, says so and opens the import it made (UC 4.16 bước 3)', async () => {
    const sent = recordUpload();
    const { router } = await renderPageSignedIn();

    await importPayroll('9/2026');

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/ledger/payroll-imports/pi-2026-09'),
    );
    expect(
      await screen.findByText('Đã nhập tệp lương tháng 09/2026 của Mindra, 16 bút toán nháp'),
    ).toBeInTheDocument();
    expect(screen.getByText('Hãy so tổng với tệp rồi ghi sổ lần nhập')).toBeInTheDocument();
    expect(sent.body).toMatch(/name="salaryMonth"\s+2026-09\s/);
    // jsdom hands the file over without its name: that the field holds a file is what shows.
    expect(sent.body).toContain('name="file"; filename=');
  });

  it('opens the import of a file nobody of was taken in, which says so itself (UC 4.16, 3a)', async () => {
    recordUpload(toPayrollImport(payrollImportNobodyDetailFixture));
    const { router } = await renderPageSignedIn();

    await importPayroll('07/2026');

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/ledger/payroll-imports/pi-2026-07'),
    );
    expect(screen.queryByText(/^Đã nhập tệp/)).not.toBeInTheDocument();
  });

  it('waits for the file it sent: nothing closes the dialog meanwhile', async () => {
    server.use(
      http.post(IMPORTS_URL, async () => {
        await delay('infinite');
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    await renderPageSignedIn();

    const dialog = await importPayroll();

    expect(await dialog.findByRole('button', { name: 'Đang nhập…' })).toBeDisabled();
    expect(dialog.getByRole('button', { name: 'Hủy' })).toBeDisabled();
    expect(dialog.month()).toBeDisabled();
    expect(dialog.file()).toBeDisabled();
    expect(dialog.account('Tài khoản BHXH')).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it.each([
    [
      'is not the template',
      payrollImportRefusalFixtures.fileInvalid,
      'Tệp thiếu cột Mã nhân viên, Thực lĩnh. Hãy tải mẫu tệp và nhập lại',
    ],
    [
      'cannot be read',
      payrollImportRefusalFixtures.fileUnreadable,
      'Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác',
    ],
    [
      'another program wrote in a way of its own (1307-q4)',
      payrollImportRefusalFixtures.fileOfAnotherProgram,
      'Finny không đọc được tệp này. Hãy mở tệp bằng Excel, lưu lại dạng .xlsx rồi chọn lại',
    ],
    [
      'has cells far away from the table',
      payrollImportRefusalFixtures.fileTooHeavy,
      'Tệp có dòng hoặc cột thừa ở quá xa bảng số liệu nên Finny không đọc được. Hãy xóa các dòng, cột đó, lưu tệp rồi chọn lại',
    ],
    [
      'asks for a password',
      payrollImportRefusalFixtures.fileLocked,
      'Tệp đang đặt mật khẩu nên Finny không đọc được. Hãy bỏ mật khẩu, lưu tệp rồi chọn lại',
    ],
    [
      'is of another kind',
      payrollImportRefusalFixtures.fileTypeNotAllowed,
      'Tệp bang-luong-09-2026.xlsx không đúng loại. Hãy chọn tệp Excel .xlsx',
    ],
    [
      'is too large',
      payrollImportRefusalFixtures.fileTooLarge,
      'Tệp bang-luong-09-2026.xlsx lớn hơn 5 MB. Hãy giảm dung lượng, chia thành nhiều tệp hoặc chọn tệp khác',
    ],
  ])('tells at its box a file that %s (UC 4.16, 2a)', async (_case, refusal, sentence) => {
    refuseUploadWith(refusal);
    const { router } = await renderPageSignedIn();

    const dialog = await importPayroll();

    expect(await dialog.findByRole('alert')).toHaveTextContent(sentence);
    expect(dialog.file()).toBeInvalid();
    expect(dialog.file()).toHaveAccessibleDescription(sentence);
    expect(router.state.location.pathname).toBe('/');

    // The corrected file is another file: what was wrong with the last one no longer stands.
    await userEvent.upload(dialog.file(), payrollFile('bang-luong-09-2026-sua.xlsx'));

    expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('tells a file of another kind, or too large, before anything is sent', async () => {
    await renderPageSignedIn();
    const dialog = await openDialog();
    const user = userEvent.setup({ applyAccept: false });

    await user.upload(dialog.file(), payrollFile('bang-luong.pdf', 'application/pdf'));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Tệp bang-luong.pdf không đúng loại. Hãy chọn tệp Excel .xlsx',
    );

    const largest = payrollFile('vua-du.xlsx');
    Object.defineProperty(largest, 'size', { value: PAYROLL_IMPORT_MAX_FILE_BYTES });
    await user.upload(dialog.file(), largest);
    await waitFor(() => expect(dialog.queryByRole('alert')).not.toBeInTheDocument());

    const tooLarge = payrollFile('qua-lon.xlsx');
    Object.defineProperty(tooLarge, 'size', { value: PAYROLL_IMPORT_MAX_FILE_BYTES + 1 });
    await user.upload(dialog.file(), tooLarge);
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Tệp qua-lon.xlsx lớn hơn 5 MB. Hãy giảm dung lượng, chia thành nhiều tệp hoặc chọn tệp khác',
    );
  });

  it('tells each refused account at its box, until one of the boxes changes', async () => {
    refuseUploadWith(payrollImportRefusalFixtures.accountsRefused);
    await renderPageSignedIn();

    const dialog = await importPayroll();

    await waitFor(() => expect(dialog.getAllByRole('alert')).toHaveLength(3));
    expect(dialog.account('Tài khoản lương phải trả')).toHaveAccessibleDescription(
      'Tài khoản 3341 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng',
    );
    expect(dialog.account('Tài khoản BHXH')).toHaveAccessibleDescription(
      'Tài khoản 3383 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng, như 33831',
    );
    expect(dialog.account('Tài khoản tạm ứng')).toHaveAccessibleDescription(
      'Chưa chọn Tài khoản tạm ứng. Hãy chọn Tài khoản tạm ứng',
    );

    // Two boxes may hold the same account.
    await userEvent.click(dialog.account('Tài khoản tạm ứng'));
    await userEvent.click(await screen.findByRole('option', { name: /1388/ }));

    await waitFor(() => expect(dialog.queryByRole('alert')).not.toBeInTheDocument());
    expect(dialog.account('Tài khoản tạm ứng')).toHaveValue('1388 · Phải thu khác');
  });

  it('offers the account a refusal names, divided since the dialog opened', async () => {
    refuseUploadWith(payrollImportRefusalFixtures.accountsRefused);
    await renderPageSignedIn();
    const dialog = await openDialog();
    serveDividedInsurance();
    await userEvent.type(dialog.month(), '09/2026');
    await userEvent.upload(dialog.file(), payrollFile());

    await userEvent.click(dialog.send());

    const box = dialog.account('Tài khoản BHXH');
    await waitFor(() => expect(box).toHaveValue(''));
    expect(box).toHaveAccessibleDescription(/như 33831$/);
    await userEvent.type(box, '3383');
    await userEvent.click(await screen.findByRole('option', { name: /33831/ }));
    expect(box).toHaveValue('33831 · Bảo hiểm xã hội phải nộp');
    // Reading the chart again takes nothing of what was typed.
    expect(dialog.month()).toHaveValue('09/2026');
    expect(dialog.getByText('bang-luong-09-2026.xlsx')).toBeInTheDocument();
  });

  it.each([
    [
      'is locked (UC 4.16, 2h)',
      payrollImportRefusalFixtures.periodLocked,
      'Kỳ 09/2026 đã khóa. Hãy nhờ Kế toán trưởng mở lại kỳ rồi nhập',
    ],
    [
      'was never declared',
      payrollImportRefusalFixtures.monthWithoutPeriod,
      'Tháng lương 09/2026 chưa thuộc kỳ kế toán nào. Hãy nhờ kế toán trưởng khai báo kỳ rồi nhập',
    ],
  ])('says at the month that its period %s', async (_case, refusal, sentence) => {
    refuseUploadWith(refusal);
    await renderPageSignedIn();

    const dialog = await importPayroll();

    expect(await dialog.findByRole('alert')).toHaveTextContent(sentence);
    expect(dialog.month()).toHaveAccessibleDescription(sentence);
  });

  it('tells the range the backend holds the month against when it refuses it (UC 4.16, 1b)', async () => {
    // The page read a wider range than the backend now keeps.
    server.use(
      http.get('*/accounting/overview', () =>
        HttpResponse.json({
          ...accountingOverviewFixture,
          catchUp: { from: '2025-07-01', to: '2027-12-31' },
        }),
      ),
    );
    refuseUploadWith(payrollImportRefusalFixtures.monthOutOfRange);
    await renderPageSignedIn();

    const dialog = await importPayroll('02/2027');

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Tháng lương 02/2027 nằm ngoài khoảng nhập bù, từ 07/2025 tới 12/2026. Từ 01/2027 hãy lập bút toán lương ở Thêm bút toán',
    );
  });

  it.each([
    [
      'books that are busy',
      { status: 409, body: { code: EApiErrorCode.LedgerBusy } },
      'Sổ đang bận xử lý một thao tác khác. Hãy thử lại sau ít phút.',
    ],
    [
      'an import made the first time and cancelled since',
      payrollImportRefusalFixtures.stale,
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    ],
    [
      'an answer that did not come in time',
      { status: 504, body: {} },
      'Máy chủ phản hồi quá lâu. Thao tác có thể đã được thực hiện: hãy kiểm tra lại trước khi thử lần nữa.',
    ],
  ])('says apart from the boxes what is about %s', async (_case, refusal, sentence) => {
    refuseUploadWith(refusal);
    await renderPageSignedIn();

    const dialog = await importPayroll();

    expect(await dialog.findByRole('alert')).toHaveTextContent(sentence);
    expect(dialog.month()).toBeValid();
    expect(dialog.file()).toBeValid();
    expect(dialog.send()).toBeEnabled();
  });

  it('reads the list again once it is closed on an answer that never came', async () => {
    let reads = 0;
    server.use(
      http.get(IMPORTS_URL, () => {
        reads += 1;
        return undefined;
      }),
    );
    refuseUploadWith({ status: 504, body: {} });
    await renderPageSignedIn();
    const dialog = await importPayroll();
    await dialog.findByRole('alert');
    expect(reads).toBe(1);

    await userEvent.click(dialog.getByRole('button', { name: 'Hủy' }));
    await answerLeave('Vẫn rời đi');

    await waitFor(() => expect(reads).toBe(2));
  });

  it('has the file chosen again when it did not get through (MSG-CHUNG-35)', async () => {
    server.use(http.post(IMPORTS_URL, () => HttpResponse.error()));
    await renderPageSignedIn();

    const dialog = await importPayroll();

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
    );
    expect(dialog.file()).toBeInvalid();
    const sent = recordUpload();
    const open = vi.spyOn(HTMLElement.prototype, 'click').mockImplementation(() => undefined);
    await userEvent.click(dialog.getByRole('button', { name: 'Tải lại' }));

    // The box is empty and its file dialog opens: nothing is sent again on its own.
    expect(open.mock.contexts).toEqual([dialog.file()]);
    expect(dialog.getByText('Chọn tệp .xlsx')).toBeInTheDocument();
    await waitFor(() => expect(dialog.queryByRole('alert')).not.toBeInTheDocument());
    expect(dialog.month()).toHaveValue('09/2026');
    expect(sent.body).toBe('');

    await userEvent.upload(dialog.file(), payrollFile());
    await userEvent.click(dialog.send());
    expect(
      await screen.findByText('Đã nhập tệp lương tháng 09/2026 của Mindra, 16 bút toán nháp'),
    ).toBeInTheDocument();
  });

  it('saves the template under its name (UC 4.16 bước 2)', async () => {
    const toUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:template');
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    await renderPageSignedIn();
    const dialog = await openDialog();

    await userEvent.click(dialog.getByRole('button', { name: 'Tải mẫu tệp' }));

    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(toUrl).toHaveBeenCalledWith(expect.any(Blob));
    const [link] = click.mock.contexts;
    expect(link).toHaveAttribute('download', 'mau-bang-luong-nhap-bu.xlsx');
    expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says under "Tải mẫu tệp" when the template could not be read', async () => {
    server.use(
      http.get('*/payroll-imports/template', () =>
        HttpResponse.json({ code: 'INTERNAL' }, { status: 500 }),
      ),
    );
    await renderPageSignedIn();
    const dialog = await openDialog();

    await userEvent.click(dialog.getByRole('button', { name: 'Tải mẫu tệp' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Đã có lỗi xảy ra. Vui lòng thử lại.',
    );
  });
});
