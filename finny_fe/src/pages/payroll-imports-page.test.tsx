import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  accountingOverviewFixture,
  emptyPayrollImportPageFixture,
  expectRefusedPage,
  mindraFixture,
  payrollImportPageFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';
import { PayrollImportsPage } from './payroll-imports-page';

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const IMPORTS_URL = '*/payroll-imports';
const REFUSAL = 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên';

const renderPage = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<PayrollImportsPage />, { locale: 'vi', ...options });

/** The page as someone who may take a file in sees it, once the imports are on screen. */
const renderPageSignedIn = async (options?: Parameters<typeof renderWithProviders>[1]) => {
  signInWith(cells(EPermissionAction.View, EPermissionAction.Create), mindraFixture);
  const view = renderPage(options);
  await screen.findByRole('button', { name: 'Nhập bảng lương' });
  return view;
};

describe('PayrollImportsPage', () => {
  beforeAll(stubModalDialogs);

  it('shows the imports as the design draws them (Figma 1665:235078)', async () => {
    await renderPageSignedIn();

    expect(screen.getByRole('heading', { level: 1, name: 'Lương nhập bù' })).toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(breadcrumb).getByRole('link', { name: 'Kế toán' })).toHaveAttribute(
      'href',
      '/ledger',
    );
    expect(breadcrumb).toHaveTextContent('Kế toánLương nhập bù');
    expect(
      screen.getByText('Pháp nhân: Mindra · nhập bù bảng lương các tháng từ 07/2025 tới 12/2026'),
    ).toBeInTheDocument();

    const card = screen.getByRole('region', { name: 'Các lần nhập' });
    expect(card).toHaveTextContent('4 lần nhập');
    const table = within(card).getByRole('table');
    const [header, ...rows] = within(table).getAllByRole('row');
    expect(header).toHaveTextContent('Tháng lươngTệpNgười nhậpThời điểm nhậpSố bút toánTrạng thái');
    // Who may take files in deletes a draft from the menu of its row (UC 4.16, 5b).
    expect(rows.map((row) => row.textContent)).toEqual([
      '09/2026bang-luong-09-2026.xlsxLê Minh Châu07/01/2027 15:4016NhápThao tác',
      '12/2026bang-luong-12-2026.xlsxLê Minh Châu05/01/2027 10:2018Đã ghi sổ',
      '11/2026bang-luong-11-2026.xlsxLê Minh Châu05/01/2027 09:4518Đã ghi sổ một phần',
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
      'Bảng lương 09/2026bang-luong-09-2026.xlsx · Lê Minh Châu · 07/01/2027 15:40 · 16 bút toánNháp',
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
      await screen.findByText('Pháp nhân: Mindra · không có tháng lương nào cần nhập bù'),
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
    await expectRefusedPage({ routes, route: '/ledger/payroll-imports', sentence: REFUSAL });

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

  it('cancels a posted import from the menu of its row (UC 4.16, 7a)', async () => {
    signInWith(cells(EPermissionAction.View, EPermissionAction.AmendPosted), mindraFixture);
    const { router } = renderPage();
    const table = await screen.findByRole('table');
    const start = router.state.location.pathname;

    // Posted as a whole or in part: the draft and the cancelled one have no menu.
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
    expect(dialog).toHaveAccessibleName('Hủy lần nhập lương tháng 12/2026?');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), 'Sai tệp');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lần nhập' }));

    expect(
      await screen.findByText('Đã hủy lần nhập lương tháng 12/2026 của Mindra, 18 bút toán'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // The menu is not the row: the list stays.
    expect(router.state.location.pathname).toBe(start);
  });

  it('deletes a draft from the menu of its row (UC 4.16, 5b)', async () => {
    const { router } = await renderPageSignedIn();
    const table = screen.getByRole('table');
    const start = router.state.location.pathname;

    await userEvent.click(
      within(table).getByRole('button', { name: 'Thao tác với lần nhập bảng lương 09/2026' }),
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'Xóa lần nhập' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAccessibleName('Xóa lần nhập lương tháng 09/2026?');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(
      await screen.findByText('Đã xóa lần nhập lương tháng 09/2026 của Mindra'),
    ).toBeInTheDocument();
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
