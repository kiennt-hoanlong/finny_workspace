import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EEntryImportFileIssueCode,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import {
  accountingOverviewFixture,
  answerLeaveQuestion,
  emptyEntryImportPageFixture,
  entryImportPageFixture,
  expectRefusedPage,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';
import { EntryImportsPage } from './entry-imports-page';
import { LeaveGuard } from './leave-guard';

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const IMPORTS_URL = '*/entry-imports';
const CHECKS_URL = '*/entry-imports/checks';
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const FILE_NAME = 'so-nhat-ky-chung-07-2025.xlsx';
const REFUSAL = 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên';
const CONNECTION_LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';

const entriesFile = (name = FILE_NAME, type = XLSX_TYPE) => new File(['PK'], name, { type });

/** Under the question asked before unsaved input is lost, as every page of the app is. */
const renderPage = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(
    <Routes>
      <Route element={<LeaveGuard />}>
        <Route element={<EntryImportsPage />} path="/" />
        <Route element={null} path="*" />
      </Route>
    </Routes>,
    { locale: 'vi', ...options },
  );

/** The page as someone who may take a file in sees it, once the imports are on screen. */
const renderPageSignedIn = async (options?: Parameters<typeof renderWithProviders>[1]) => {
  signInWith(cells(EPermissionAction.View, EPermissionAction.Create), mindraFixture);
  const view = renderPage(options);
  await screen.findByRole('button', { name: 'Nhập bút toán' });
  return view;
};

const openDialog = async (): Promise<HTMLElement> => {
  await userEvent.click(screen.getByRole('button', { name: 'Nhập bút toán' }));
  return screen.findByRole('dialog', { name: 'Nhập bút toán' });
};

const fileBoxOf = (dialog: HTMLElement): HTMLElement => within(dialog).getByLabelText(/^Tệp Excel/);

/** Chooses a file in the dialog and presses "Nhập". */
const importEntries = async (file = entriesFile()): Promise<HTMLElement> => {
  const dialog = await openDialog();
  await userEvent.upload(fileBoxOf(dialog), file);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Nhập' }));
  return dialog;
};

const refuseFileWith = (status: number, body: object): void => {
  server.use(http.post(CHECKS_URL, () => HttpResponse.json(body, { status })));
};

describe('EntryImportsPage', () => {
  beforeAll(stubModalDialogs);

  it('shows the imports as the design draws them (design 4.17 bước 1)', async () => {
    await renderPageSignedIn();

    expect(screen.getByRole('heading', { level: 1, name: 'Bút toán nhập bù' })).toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(breadcrumb).getByRole('link', { name: 'Kế toán' })).toHaveAttribute(
      'href',
      '/ledger',
    );
    expect(breadcrumb).toHaveTextContent('Kế toánBút toán nhập bù');
    expect(
      screen.getByText('Pháp nhân: Mindra · nhập bù bút toán các kỳ từ 07/2025 tới 12/2026'),
    ).toBeInTheDocument();

    const card = screen.getByRole('region', { name: 'Các lần nhập' });
    expect(card).toHaveTextContent('4 lần nhập');
    const [header, ...rows] = within(within(card).getByRole('table')).getAllByRole('row');
    expect(header).toHaveTextContent(
      'TệpKỳ trong tệpNgười nhậpThời điểm nhậpSố bút toánTrạng thái',
    );
    expect(rows.map((row) => row.textContent)).toEqual([
      'so-nhat-ky-chung-07-2025.xlsx07/2025Lê Minh Châu12/01/2027 10:052Nháp',
      'so-nhat-ky-chung-08-2025.xlsx08/2025 – 09/2025Lê Minh Châu11/01/2027 15:303Đã ghi sổ một phần',
      'so-nhat-ky-chung-10-2025.xlsx10/2025Trần Thị Bình10/01/2027 09:102Đã ghi sổ',
      'so-nhat-ky-chung-11-2025.xlsx11/2025Lê Minh Châu09/01/2027 14:002Đã hủy',
    ]);
    // Fits one page: no pager.
    expect(screen.queryByText(/^Tổng số/)).not.toBeInTheDocument();
  });

  it('opens an import from its row, by the link or by a click anywhere on the row', async () => {
    const { router } = await renderPageSignedIn();
    const table = screen.getByRole('table');

    expect(
      within(table).getByRole('link', {
        name: 'Mở lần nhập tệp so-nhat-ky-chung-10-2025.xlsx',
      }),
    ).toHaveAttribute('href', '/ledger/entry-imports/ei-2025-10');

    await userEvent.click(within(table).getByText('Đã hủy'));

    expect(router.state.location.pathname).toBe('/ledger/entry-imports/ei-2025-11');
  });

  it('lists the imports of a phone as items that open them', async () => {
    await renderPageSignedIn();

    const list = within(screen.getByRole('region', { name: 'Các lần nhập' })).getByRole('list');
    const [first] = within(list).getAllByRole('link');
    expect(first).toHaveAttribute('href', '/ledger/entry-imports/ei-2025-07');
    expect(first).toHaveTextContent('so-nhat-ky-chung-07-2025.xlsx');
    expect(first).toHaveTextContent('Nháp');
  });

  it('has no "Nhập bút toán" without Tạo, at a company no longer in use, or without months (d1 e)', async () => {
    signInWith(cells(EPermissionAction.View, EPermissionAction.Post), mindraFixture);
    const withoutCreate = renderPage();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nhập bút toán' })).not.toBeInTheDocument();
    withoutCreate.unmount();

    signInWith(cells(EPermissionAction.View, EPermissionAction.Create), {
      ...mindraFixture,
      isActive: false,
    });
    const inactive = renderPage();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nhập bút toán' })).not.toBeInTheDocument();
    inactive.unmount();

    signInWith(cells(EPermissionAction.View, EPermissionAction.Create), mindraFixture);
    server.use(
      http.get('*/accounting/overview', () =>
        HttpResponse.json({ ...accountingOverviewFixture, catchUp: null }),
      ),
    );
    renderPage();
    expect(
      await screen.findByText('Pháp nhân: Mindra · không có kỳ nào cần nhập bù'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nhập bút toán' })).not.toBeInTheDocument();
  });

  it('says that nothing was taken in yet (d9 q)', async () => {
    server.use(http.get(IMPORTS_URL, () => HttpResponse.json(emptyEntryImportPageFixture)));
    await renderPageSignedIn();

    const card = screen.getByRole('region', { name: 'Các lần nhập' });
    expect(card).toHaveTextContent('0 lần nhập');
    expect(within(card).getByText('Chưa có lần nhập nào')).toBeInTheDocument();
    expect(within(card).queryByRole('table')).not.toBeInTheDocument();
  });

  it('pages the imports once they no longer fit one page', async () => {
    const urls: string[] = [];
    server.use(
      http.get(IMPORTS_URL, ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page') ?? 1);
        return HttpResponse.json({
          ...entryImportPageFixture,
          meta: { page, limit: 50, total: 120, totalPages: 3 },
        });
      }),
    );
    await renderPageSignedIn({ onUrlUpdate: ({ queryString }) => urls.push(queryString) });

    expect(screen.getByText('Tổng số: 120 dòng')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));

    expect(urls).toEqual(['?page=2']);
  });

  it('goes to the last page there is from a page past it', async () => {
    const urls: string[] = [];
    server.use(
      http.get(IMPORTS_URL, () =>
        HttpResponse.json({
          items: [],
          meta: { page: 9, limit: 50, total: 120, totalPages: 3 },
        }),
      ),
    );
    signInWith(cells(EPermissionAction.View), mindraFixture);
    renderPage({
      searchParams: '?page=9',
      onUrlUpdate: ({ queryString }) => urls.push(queryString),
    });

    await waitFor(() => expect(urls).toEqual(['?page=3']));
  });

  it('tells who may not see the books why, in the place of the page', async () => {
    signInWith(cells(EPermissionAction.Create), mindraFixture);
    await expectRefusedPage({ routes, route: '/ledger/entry-imports', sentence: REFUSAL });

    // The cell was taken away after the session was read: the backend refuses.
    signInWith(cells(EPermissionAction.View), mindraFixture);
    server.use(
      http.get(IMPORTS_URL, () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    renderPage();
    expect(await screen.findByText(REFUSAL)).toBeInTheDocument();
  });

  it('offers to read the imports again when they could not be read', async () => {
    signInWith(cells(EPermissionAction.View), mindraFixture);
    server.use(
      http.get(IMPORTS_URL, () => HttpResponse.json({ code: 'INTERNAL' }, { status: 500 }), {
        once: true,
      }),
    );
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  describe('the "Nhập bút toán" dialog', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('draws the dialog of the design (design 4.17 bước 2) and closes on "Hủy"', async () => {
      await renderPageSignedIn();
      const dialog = await openDialog();

      expect(dialog).toHaveAccessibleDescription(
        'Chọn tệp Excel theo mẫu của Finny. Mỗi dòng trong tệp là một cặp Nợ, Có',
      );
      expect(fileBoxOf(dialog)).toBeRequired();
      expect(within(dialog).getByText('Chọn tệp .xlsx')).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Tải mẫu tệp' })).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Nhập' })).toBeEnabled();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('asks before a chosen file is lost, on Esc as on "Hủy" (MSG-CHUNG-37)', async () => {
      await renderPageSignedIn();
      const dialog = await openDialog();
      await userEvent.upload(fileBoxOf(dialog), entriesFile());

      await userEvent.keyboard('{Escape}');
      await answerLeaveQuestion('Ở lại');

      expect(within(dialog).getByText(FILE_NAME)).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
      await answerLeaveQuestion('Vẫn rời đi');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('asks for the file in the words of the field', async () => {
      await renderPageSignedIn();
      const dialog = await openDialog();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Nhập' }));

      expect(
        await within(dialog).findByText('Chưa chọn Tệp Excel. Hãy chọn Tệp Excel'),
      ).toBeInTheDocument();
    });

    it('sends the file and opens the check of it, with nothing made yet (UC 4.17 bước 2, 3)', async () => {
      const sent = { body: '' };
      server.use(
        http.post(CHECKS_URL, async ({ request }) => {
          sent.body = await request.text();
          return HttpResponse.json({ id: 'eic-1', fileName: FILE_NAME }, { status: 201 });
        }),
      );
      const { router } = await renderPageSignedIn();

      await importEntries();

      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/ledger/entry-imports/checks/eic-1'),
      );
      expect(sent.body).toContain('name="file"; filename=');
    });

    it('waits for the file it sent: nothing closes the dialog meanwhile', async () => {
      server.use(
        http.post(CHECKS_URL, async () => {
          await delay('infinite');
          return HttpResponse.json({}, { status: 500 });
        }),
      );
      await renderPageSignedIn();

      const dialog = await importEntries();

      expect(await within(dialog).findByRole('button', { name: 'Đang nhập…' })).toBeDisabled();
      expect(within(dialog).getByRole('button', { name: 'Hủy' })).toBeDisabled();
      await userEvent.keyboard('{Escape}');
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it.each([
      {
        what: 'more than one sheet',
        code: EEntryImportFileIssueCode.NotOneSheet,
        params: {},
        sentence: 'Tệp không phải Excel một trang. Hãy tải mẫu tệp và nhập lại',
      },
      {
        what: 'columns it lacks',
        code: EEntryImportFileIssueCode.ColumnsMissing,
        params: { columns: ['Số tiền', 'Loại tiền'] },
        sentence: 'Tệp thiếu cột Số tiền, Loại tiền. Hãy tải mẫu tệp và nhập lại',
      },
      {
        what: 'a column twice',
        code: EEntryImportFileIssueCode.ColumnRepeated,
        params: { column: 'Số tiền' },
        sentence: 'Tệp có hai cột Số tiền. Hãy tải mẫu tệp và nhập lại',
      },
      {
        what: 'too many rows',
        code: EEntryImportFileIssueCode.TooManyRows,
        params: { rowCount: 10_001 },
        sentence:
          'Tệp có 10.001 dòng, tối đa 10.000 dòng. Hãy chia thành nhiều tệp, mỗi tệp một lần nhập',
      },
      {
        what: 'no row',
        code: EEntryImportFileIssueCode.NoRows,
        params: {},
        sentence: 'Tệp chưa có dòng dữ liệu nào. Hãy điền số liệu vào tệp mẫu rồi nhập lại',
      },
    ])('says that a file has $what (UC 4.17 2a)', async ({ code, params, sentence }) => {
      refuseFileWith(422, {
        code: EApiErrorCode.EntryImportFileInvalid,
        details: [{ code, params }],
      });
      const { router } = await renderPageSignedIn();

      const dialog = await importEntries();

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(sentence);
      expect(fileBoxOf(dialog)).toBeInvalid();
      expect(router.state.location.pathname).toBe('/');

      // The corrected file is another file: what was wrong with the last one no longer stands.
      await userEvent.upload(fileBoxOf(dialog), entriesFile('so-nhat-ky-chung-sua.xlsx'));

      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    });

    it.each([
      {
        status: 400,
        code: EApiErrorCode.UploadFileInvalid,
        sentence: 'Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác',
      },
      {
        status: 400,
        code: EApiErrorCode.UploadWorkbookUnreadable,
        sentence:
          'Finny không đọc được tệp này. Hãy mở tệp bằng Excel, lưu lại dạng .xlsx rồi chọn lại',
      },
      {
        status: 400,
        code: EApiErrorCode.UploadWorkbookTooHeavy,
        sentence:
          'Tệp có dòng hoặc cột thừa ở quá xa bảng số liệu nên Finny không đọc được. Hãy xóa các dòng, cột đó, lưu tệp rồi chọn lại',
      },
      {
        status: 400,
        code: EApiErrorCode.UploadWorkbookLocked,
        sentence:
          'Tệp đang đặt mật khẩu nên Finny không đọc được. Hãy bỏ mật khẩu, lưu tệp rồi chọn lại',
      },
      {
        status: 400,
        code: EApiErrorCode.UploadFileTypeNotAllowed,
        sentence: `Tệp ${FILE_NAME} không đúng loại. Hãy chọn tệp Excel`,
      },
      {
        status: 413,
        code: EApiErrorCode.UploadFileTooLarge,
        sentence: `Tệp ${FILE_NAME} lớn hơn 10 MB. Hãy giảm dung lượng, chia thành nhiều tệp hoặc chọn tệp khác`,
      },
      {
        status: 503,
        code: EApiErrorCode.UploadFileNotStored,
        sentence: 'Tải tệp không thành công. Hãy thử lại',
      },
    ])('says why the server kept no file ($code)', async ({ status, code, sentence }) => {
      refuseFileWith(status, { code });
      await renderPageSignedIn();

      const dialog = await importEntries();

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(sentence);
      expect(within(dialog).getByRole('button', { name: 'Nhập' })).toBeEnabled();
    });

    it('refuses a file by its name and by its size before anything is sent (UC 4.17 2a)', async () => {
      const sent = vi.fn();
      server.use(
        http.post(CHECKS_URL, () => {
          sent();
          return HttpResponse.json({}, { status: 500 });
        }),
      );
      await renderPageSignedIn();
      const dialog = await openDialog();
      const user = userEvent.setup({ applyAccept: false });

      await user.upload(fileBoxOf(dialog), entriesFile('so-nhat-ky.pdf', 'application/pdf'));
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Tệp so-nhat-ky.pdf không đúng loại. Hãy chọn tệp Excel',
      );

      await user.upload(fileBoxOf(dialog), entriesFile('so-nhat-ky.xls'));
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Tệp so-nhat-ky.xls không đúng loại. Hãy chọn tệp Excel .xlsx',
      );

      const tooLarge = entriesFile('so-nhat-ky.xlsx');
      Object.defineProperty(tooLarge, 'size', { value: 10 * 1024 * 1024 + 1 });
      await user.upload(fileBoxOf(dialog), tooLarge);
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Tệp so-nhat-ky.xlsx lớn hơn 10 MB. Hãy giảm dung lượng, chia thành nhiều tệp hoặc chọn tệp khác',
      );

      await user.click(within(dialog).getByRole('button', { name: 'Nhập' }));
      expect(sent).not.toHaveBeenCalled();
    });

    it('asks for the file again once the connection was lost, and sends nothing by itself (7a)', async () => {
      let sent = 0;
      server.use(
        http.post(CHECKS_URL, () => {
          sent += 1;
          return HttpResponse.error();
        }),
      );
      await renderPageSignedIn();

      const dialog = await importEntries();

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(CONNECTION_LOST);
      expect(within(dialog).queryByRole('button', { name: 'Nhập' })).not.toBeInTheDocument();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Tải lại' }));

      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
      expect(within(dialog).getByText('Chọn tệp .xlsx')).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Nhập' })).toBeEnabled();
      expect(sent).toBe(1);
    });

    it('saves the template under its name (UC 4.17 bước 1)', async () => {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:template');
      const click = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => undefined);
      await renderPageSignedIn();
      const dialog = await openDialog();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Tải mẫu tệp' }));

      await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
      expect(click.mock.contexts[0]).toHaveAttribute('download', 'mau-but-toan-nhap-bu.xlsx');
    });

    it('says under "Tải mẫu tệp" when the template could not be read', async () => {
      server.use(
        http.get('*/entry-imports/template', () =>
          HttpResponse.json({ code: 'INTERNAL' }, { status: 500 }),
        ),
      );
      await renderPageSignedIn();
      const dialog = await openDialog();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Tải mẫu tệp' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Đã có lỗi xảy ra. Vui lòng thử lại.',
      );
    });
  });
});
