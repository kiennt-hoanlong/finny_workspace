import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import {
  accountingOverviewFixture,
  emptyPayrollImportPageFixture,
  mindraFixture,
  payrollImportPageFixture,
  payrollImportRefusalFixtures,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { PayrollImportsPage } from './payroll-imports-page';

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const IMPORTS_URL = '*/payroll-imports';
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const REFUSAL = 'Bạn không có quyền xem sổ kế toán của Mindra. Hãy liên hệ quản trị viên';

const payrollFile = (name = 'bang-luong-09-2026.xlsx', type = XLSX_TYPE) =>
  new File(['PK'], name, { type });

const renderPage = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<PayrollImportsPage />, { locale: 'vi', ...options });

/** The page as someone who may take a file in sees it, once the imports are on screen. */
const renderPageSignedIn = async (options?: Parameters<typeof renderWithProviders>[1]) => {
  signInWith(cells(EPermissionAction.View, EPermissionAction.Create), mindraFixture);
  const view = renderPage(options);
  await screen.findByRole('button', { name: 'Nhập bảng lương' });
  return view;
};

const refuseUploadWith = ({ status, body }: { status: number; body: object }): void => {
  server.use(http.post(IMPORTS_URL, () => HttpResponse.json(body, { status })));
};

const openDialog = async (): Promise<HTMLElement> => {
  await userEvent.click(screen.getByRole('button', { name: 'Nhập bảng lương' }));
  return screen.findByRole('dialog', { name: 'Nhập bảng lương' });
};

/** Fills the dialog and presses "Nhập". */
const importPayroll = async (month = '09/2026', file = payrollFile()): Promise<HTMLElement> => {
  const dialog = await openDialog();
  await userEvent.type(within(dialog).getByRole('textbox', { name: 'Tháng lương' }), month);
  await userEvent.upload(within(dialog).getByLabelText(/^Tệp bảng lương/), file);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Nhập' }));
  return dialog;
};

describe('PayrollImportsPage', () => {
  beforeAll(stubModalDialogs);

  it('shows the imports as the design draws them (Figma 1475:301664)', async () => {
    await renderPageSignedIn();

    expect(screen.getByRole('heading', { level: 1, name: 'Lương nhập bù' })).toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(breadcrumb).getByRole('link', { name: 'Kế toán' })).toHaveAttribute(
      'href',
      '/ledger',
    );
    expect(breadcrumb).toHaveTextContent('Kế toánLương nhập bù');
    expect(
      screen.getByText('Mindra · nhập bù bảng lương các tháng từ 07/2025 tới 12/2026'),
    ).toBeInTheDocument();

    const card = screen.getByRole('region', { name: 'Các lần nhập' });
    expect(card).toHaveTextContent('4 lần nhập');
    const table = within(card).getByRole('table');
    const [header, ...rows] = within(table).getAllByRole('row');
    expect(header).toHaveTextContent(
      'Tháng lươngTệpNgười nhậpThời điểm nhậpSố nhân viênTrạng thái',
    );
    // Who may take files in deletes a draft from the menu of its row (design 4.16 bước 8).
    expect(rows.map((row) => row.textContent)).toEqual([
      '09/2026bang-luong-09-2026.xlsxLê Minh Châu07/01/2027 15:4016Chưa ghi sổThao tác',
      '12/2026bang-luong-12-2026.xlsxLê Minh Châu05/01/2027 10:2018Đã ghi sổ',
      '11/2026bang-luong-11-2026.xlsxLê Minh Châu05/01/2027 09:4518Đã ghi sổ',
      '10/2026bang-luong-10-2026.xlsxTrần Thị Bình04/01/2027 16:1017Đã hủy',
    ]);
    // Fits one page: no pager.
    expect(screen.queryByText(/^Tổng số/)).not.toBeInTheDocument();
  });

  it('opens an import from its row, by the link or by a click anywhere on the row', async () => {
    const { router } = await renderPageSignedIn();
    const table = screen.getByRole('table');

    expect(
      within(table).getByRole('link', { name: 'Mở lần nhập bảng lương 12/2026' }),
    ).toHaveAttribute('href', '/ledger/payroll-imports/pi-2026-12');

    await userEvent.click(within(table).getByText('bang-luong-10-2026.xlsx'));

    expect(router.state.location.pathname).toBe('/ledger/payroll-imports/pi-2026-10');
  });

  it('lists the imports of a phone as items that open them', async () => {
    await renderPageSignedIn();

    const list = within(screen.getByRole('region', { name: 'Các lần nhập' })).getByRole('list');
    const [first] = within(list).getAllByRole('link');
    expect(first).toHaveAttribute('href', '/ledger/payroll-imports/pi-2026-09');
    expect(first).toHaveTextContent(
      'Bảng lương 09/2026bang-luong-09-2026.xlsx · Lê Minh Châu · 07/01/2027 15:40 · 16 nhân viênChưa ghi sổ',
    );
  });

  it('has no "Nhập bảng lương" without Tạo, at a company no longer in use, or without months', async () => {
    signInWith(cells(EPermissionAction.View, EPermissionAction.Post), mindraFixture);
    const withoutCreate = renderPage();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nhập bảng lương' })).not.toBeInTheDocument();
    withoutCreate.unmount();

    signInWith(cells(EPermissionAction.View, EPermissionAction.Create), {
      ...mindraFixture,
      isActive: false,
    });
    const inactive = renderPage();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nhập bảng lương' })).not.toBeInTheDocument();
    inactive.unmount();

    signInWith(cells(EPermissionAction.View, EPermissionAction.Create), mindraFixture);
    server.use(
      http.get('*/accounting/overview', () =>
        HttpResponse.json({ ...accountingOverviewFixture, catchUp: null }),
      ),
    );
    renderPage();
    expect(
      await screen.findByText('Mindra · không có tháng lương nào cần nhập bù'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nhập bảng lương' })).not.toBeInTheDocument();
  });

  it('says that nothing was taken in yet', async () => {
    server.use(http.get(IMPORTS_URL, () => HttpResponse.json(emptyPayrollImportPageFixture)));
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
          ...payrollImportPageFixture,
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
    const withoutView = renderPage();
    expect(await screen.findByText(REFUSAL)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    withoutView.unmount();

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

  describe('the "Nhập bảng lương" dialog', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('draws the dialog of the design (Figma 1476:309732) and closes on "Hủy"', async () => {
      await renderPageSignedIn();
      const dialog = await openDialog();

      expect(dialog).toHaveAccessibleDescription(
        'Chọn tháng lương rồi chọn tệp Excel theo mẫu của Finny',
      );
      expect(within(dialog).getByRole('textbox', { name: 'Tháng lương' })).toBeRequired();
      expect(within(dialog).getByLabelText(/^Tệp bảng lương/)).toBeRequired();
      expect(within(dialog).getByText('Chọn tệp .xlsx')).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Tải mẫu tệp' })).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Nhập' })).toBeEnabled();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('tells a month out of the catch-up range at its box and holds "Nhập" (Figma 1476:309783)', async () => {
      const sent = vi.fn();
      server.use(
        http.post(IMPORTS_URL, () => {
          sent();
          return HttpResponse.json({}, { status: 500 });
        }),
      );
      await renderPageSignedIn();
      const dialog = await openDialog();
      const month = within(dialog).getByRole('textbox', { name: 'Tháng lương' });

      await userEvent.type(month, '2/2027');
      await userEvent.upload(within(dialog).getByLabelText(/^Tệp bảng lương/), payrollFile());

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Tháng lương 02/2027 nằm ngoài khoảng nhập bù, từ 07/2025 tới 12/2026. Hãy chọn tháng trong khoảng này',
      );
      expect(month).toBeInvalid();
      expect(month).toHaveAccessibleDescription(/^Tháng lương 02\/2027 nằm ngoài khoảng nhập bù/);
      expect(within(dialog).getByRole('button', { name: 'Nhập' })).toBeDisabled();
      expect(within(dialog).getByText('bang-luong-09-2026.xlsx')).toBeInTheDocument();

      await userEvent.clear(month);
      await userEvent.type(month, '12/2026');

      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Nhập' })).toBeEnabled();
      expect(sent).not.toHaveBeenCalled();
    });

    it('asks for the month and the file, and for a month it can read', async () => {
      await renderPageSignedIn();
      const dialog = await openDialog();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Nhập' }));

      expect(await within(dialog).findByText('Hãy nhập tháng lương')).toBeInTheDocument();
      expect(within(dialog).getByText('Hãy chọn tệp bảng lương')).toBeInTheDocument();

      await userEvent.type(within(dialog).getByRole('textbox', { name: 'Tháng lương' }), '2026');

      expect(
        await within(dialog).findByText('Tháng lương viết theo dạng mm/yyyy, ví dụ 09/2026'),
      ).toBeInTheDocument();
    });

    it('takes the file of a month in and opens the import it made (design 4.16 bước 4)', async () => {
      const sent = { body: '' };
      server.use(
        http.post(IMPORTS_URL, async ({ request }) => {
          sent.body = await request.text();
          return HttpResponse.json(payrollImportPageFixture.items[0], { status: 201 });
        }),
      );
      const { router } = await renderPageSignedIn();

      await importPayroll('9/2026');

      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/ledger/payroll-imports/pi-2026-09'),
      );
      expect(sent.body).toMatch(/name="salaryMonth"\s+2026-09\s/);
      // jsdom hands the file over without its name: that the field holds a file is what shows.
      expect(sent.body).toContain('name="file"; filename=');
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

      expect(await within(dialog).findByRole('button', { name: 'Đang nhập…' })).toBeDisabled();
      expect(within(dialog).getByRole('button', { name: 'Hủy' })).toBeDisabled();
      expect(within(dialog).getByRole('textbox', { name: 'Tháng lương' })).toBeDisabled();
      await userEvent.keyboard('{Escape}');
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('lists everything wrong with a refused file, each with its row and column (UC 4.16 2c to 2k)', async () => {
      refuseUploadWith(payrollImportRefusalFixtures.fileInvalid);
      const { router } = await renderPageSignedIn();

      const dialog = await importPayroll();

      const alert = await within(dialog).findByRole('alert');
      expect(alert).toHaveTextContent(
        'Tệp có 7 lỗi nên chưa nhập dòng nào. Hãy sửa tệp rồi nhập lại',
      );
      expect(
        within(alert)
          .getAllByRole('listitem')
          .map((item) => item.textContent),
      ).toEqual([
        'Dòng 2, cột Thực lĩnh: thực lĩnh 19.800.000 khác lương cộng phụ cấp trừ bảo hiểm, thuế, tạm ứng và khoản trừ khác là 19.780.000. Hãy sửa số',
        'Dòng 2, cột Tài khoản chi phí: tài khoản chi phí 6429 không dùng được. Hãy chọn tài khoản chi tiết thuộc 154, 622, 641, 642',
        'Dòng 3, cột Tháng lương: tháng lương 08/2026 khác tháng đã chọn 09/2026',
        'Dòng 3, cột Lương, Phụ cấp: số tiền không hợp lệ. Lương phải lớn hơn 0, các khoản khác không âm và là số đồng nguyên',
        'Dòng 3, cột Phòng ban: tài khoản chi phí 6421 bắt buộc phòng ban mà ô Phòng ban để trống. Hãy điền mã phòng ban',
        'Dòng 5, cột Mã nhân viên: mã nhân viên NV-0001 đã có ở dòng 2. Mỗi nhân viên một dòng',
        'Dòng 5, cột Phòng ban: phòng ban KTX không dùng được. Hãy điền mã phòng ban đang dùng ở FIN-01 FIN_Quan tri va phan quyen',
      ]);
      expect(within(dialog).getByLabelText(/^Tệp bảng lương/)).toBeInvalid();
      expect(router.state.location.pathname).toBe('/');

      // The corrected file is another file: what was wrong with the last one no longer stands.
      await userEvent.upload(
        within(dialog).getByLabelText(/^Tệp bảng lương/),
        payrollFile('bang-luong-09-2026-sua.xlsx'),
      );

      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('says that a file is not the template, whoever finds it out (UC 4.16 2a)', async () => {
      refuseUploadWith(payrollImportRefusalFixtures.templateMismatch);
      await renderPageSignedIn();

      const dialog = await importPayroll();

      const alert = await within(dialog).findByRole('alert');
      expect(alert).toHaveTextContent(/^Tệp không đúng mẫu. Hãy tải mẫu tệp và nhập lại$/);
      expect(within(alert).queryByRole('list')).not.toBeInTheDocument();

      // A file that is not Excel is told before anything is sent.
      const user = userEvent.setup({ applyAccept: false });
      await user.upload(
        within(dialog).getByLabelText(/^Tệp bảng lương/),
        payrollFile('bang-luong.pdf', 'application/pdf'),
      );

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        /^Tệp không đúng mẫu. Hãy tải mẫu tệp và nhập lại$/,
      );
    });

    it('leads to the import that holds the month already (UC 4.16 2i)', async () => {
      refuseUploadWith(payrollImportRefusalFixtures.monthTaken);
      await renderPageSignedIn();

      const dialog = await importPayroll('12/2026');

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Tháng 12/2026 của Mindra đã có lần nhập. Hãy xóa lần nhập chưa ghi sổ, hoặc sửa bút toán đã ghi sổ, hoặc hủy lần nhập rồi nhập lại',
      );
      expect(within(dialog).getByRole('link', { name: 'Mở lần nhập đang có' })).toHaveAttribute(
        'href',
        '/ledger/payroll-imports/pi-2026-12',
      );
      expect(within(dialog).getByRole('textbox', { name: 'Tháng lương' })).toBeInvalid();
    });

    it('names the locked period of the month (UC 4.16 2h)', async () => {
      refuseUploadWith(payrollImportRefusalFixtures.periodLocked);
      await renderPageSignedIn();

      const dialog = await importPayroll();

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Kỳ 09/2026 đã khóa. Hãy nhờ người có quyền Mở lại kỳ ở FIN-02 mở lại kỳ rồi nhập',
      );
    });

    it('tells the range the backend holds the month against when it refuses it (UC 4.16 1b)', async () => {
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

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Tháng lương 02/2027 nằm ngoài khoảng nhập bù, từ 07/2025 tới 12/2026. Hãy chọn tháng trong khoảng này',
      );
    });

    it('says above the fields what is about neither of them', async () => {
      refuseUploadWith({ status: 409, body: { code: EApiErrorCode.LedgerBusy } });
      await renderPageSignedIn();

      const dialog = await importPayroll();

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Sổ đang bận xử lý một thao tác khác. Hãy thử lại sau ít phút.',
      );
      expect(within(dialog).getByRole('textbox', { name: 'Tháng lương' })).toBeValid();
      expect(within(dialog).getByRole('button', { name: 'Nhập' })).toBeEnabled();
    });

    it('saves the template under its name (UC 4.16 bước 2)', async () => {
      const toUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:template');
      const click = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => undefined);
      await renderPageSignedIn();
      const dialog = await openDialog();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Tải mẫu tệp' }));

      await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
      expect(toUrl).toHaveBeenCalledWith(expect.any(Blob));
      const [link] = click.mock.contexts;
      expect(link).toHaveAttribute('download', 'mau-bang-luong-nhap-bu.xlsx');
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('says under "Tải mẫu tệp" when the template could not be read', async () => {
      server.use(
        http.get('*/payroll-imports/template', () =>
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

  it('cancels a posted import from the menu of its row (design 4.16 bước 7)', async () => {
    signInWith(cells(EPermissionAction.View, EPermissionAction.AmendPosted), mindraFixture);
    const { router } = renderPage();
    const table = await screen.findByRole('table');
    const start = router.state.location.pathname;

    // Only a posted import can be cancelled: the draft and the cancelled one have no menu.
    expect(
      within(table)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Thao tác', 'Thao tác']);
    await userEvent.click(
      within(table).getByRole('button', { name: 'Thao tác với lần nhập bảng lương 12/2026' }),
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'Hủy lần nhập' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAccessibleName('Hủy lần nhập bảng lương 12/2026?');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do hủy' }), 'Sai tệp');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lần nhập' }));

    expect(await screen.findByText('Đã hủy lần nhập bảng lương 12/2026')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // The menu is not the row: the list stays.
    expect(router.state.location.pathname).toBe(start);
  });

  it('deletes a draft from the menu of its row (design 4.16 bước 8, L5)', async () => {
    const { router } = await renderPageSignedIn();
    const table = screen.getByRole('table');
    const start = router.state.location.pathname;

    await userEvent.click(
      within(table).getByRole('button', { name: 'Thao tác với lần nhập bảng lương 09/2026' }),
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'Xóa lần nhập' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa lần nhập' }));

    expect(await screen.findByText('Đã xóa lần nhập bảng lương 09/2026')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(start);
  });

  it('leaves the menu out for who may only look', async () => {
    signInWith(cells(EPermissionAction.View), mindraFixture);
    renderPage();
    const table = await screen.findByRole('table');

    expect(within(table).queryByRole('button')).not.toBeInTheDocument();
    expect(within(table).getAllByRole('columnheader')).toHaveLength(6);
  });
});
