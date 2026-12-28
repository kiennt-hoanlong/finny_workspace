import {
  composePermissionCode,
  EAuditModule,
  EPayrollImportSkipReason,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { PAYROLL_IMPORT_ROUTE } from '@/features/journal';
import {
  composePayrollImportEntryPage,
  expectRefusedPage,
  maskedPayrollImportDetailFixture,
  maskedPayrollImportEntryPageFixture,
  mindraFixture,
  payrollImportDraftDetailFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { routes } from '../router';
import { PayrollImportPage } from './payroll-import-page';

import type { IPayrollImportEntry } from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const REFUSAL = 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên';

const renderPage = (id: string, searchParams = '') =>
  renderWithProviders(
    <Routes>
      <Route element={<PayrollImportPage />} path={PAYROLL_IMPORT_ROUTE} />
    </Routes>,
    {
      locale: 'vi',
      route: `/ledger/payroll-imports/${id}${searchParams}`,
      searchParams,
      hasUrlMemory: true,
    },
  );

/** The page of an import as someone who may see it and take files in sees it, once it is read. */
const renderImport = async (
  id = 'pi-2026-09',
  actions = [EPermissionAction.View, EPermissionAction.Create],
) => {
  signInWith(cells(...actions), mindraFixture);
  const view = renderPage(id);
  await screen.findByRole('heading', { level: 1 });
  return view;
};

/** `count` entries of 09/2026, the import of the design, one an employee. */
const composeEntries = (count: number, page = 1): IPaginatedResponse<IPayrollImportEntry> => {
  const [first] = composePayrollImportEntryPage(payrollImportDraftDetailFixture).items;
  if (!first) throw new Error('the import of 09/2026 has entries');
  const items = Array.from({ length: Math.min(50, count - (page - 1) * 50) }, (_, index) => ({
    ...first,
    id: `je-${page}-${index}`,
    description: `Lương tháng 09/2026 NV-${String((page - 1) * 50 + index + 1).padStart(4, '0')}`,
  }));
  return {
    items,
    meta: { page, limit: 50, total: count, totalPages: Math.ceil(count / 50) },
  };
};

describe('PayrollImportPage', () => {
  it('shows what the file made as the design draws it (Figma 1476:310071)', async () => {
    await renderImport();

    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(breadcrumb).getByRole('link', { name: 'Kế toán' })).toHaveAttribute(
      'href',
      '/ledger',
    );
    expect(breadcrumb).toHaveTextContent('Kế toánBảng lương 09/2026');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Bảng lương 09/2026 — kết quả nhập' }),
    ).toBeInTheDocument();
    expect(screen.getByText('bang-luong-09-2026.xlsx').closest('p')).toHaveTextContent(
      // The dots between the parts are drawn by the style sheet.
      'bang-luong-09-2026.xlsxđã nhập 16 nhân viên, bỏ qua 2 nhân viênChưa ghi sổ',
    );

    const notice = screen.getByRole('status');
    expect(notice).toHaveTextContent('2 nhân viên bị bỏ qua');
    expect(notice).toHaveTextContent(
      'Finny chỉ ghi sổ lương của 16 nhân viên đã nhập. Sửa tệp rồi nhập lại nếu cần ghi sổ cả 2 nhân viên này',
    );

    const skipped = screen.getByRole('region', { name: 'Nhân viên bị bỏ qua' });
    expect(skipped).toHaveTextContent('2 nhân viên');
    const [header, ...rows] = within(within(skipped).getByRole('table')).getAllByRole('row');
    expect(header).toHaveTextContent('Mã nhân viênChức danhLý do');
    // A code the company has no record of has no job title (L2).
    expect(rows.map((row) => row.textContent)).toEqual([
      'NV-0031Dòng 9Mã nhân viên không có trong danh mục nhân viên',
      'NV-0012Dòng 14Nhân viên khoNhân viên đã nghỉ việc trước tháng 09/2026',
    ]);
  });

  it('says which row of the file was left out for having no employee code', async () => {
    server.use(
      http.get('*/payroll-imports/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...payrollImportDraftDetailFixture,
            skippedCount: 1,
            skipped: [
              {
                lineNo: 5,
                employeeCode: '',
                jobTitle: null,
                reason: EPayrollImportSkipReason.EmployeeNotFound,
              },
            ],
          },
        }),
      ),
    );
    await renderImport();

    const skipped = screen.getByRole('region', { name: 'Nhân viên bị bỏ qua' });
    const [, row] = within(skipped).getAllByRole('row');
    expect(row).toHaveTextContent(/^Để trốngDòng 5/);
  });

  it('totals each amount column of the file, in the order of the template (UC 4.16 bước 4)', async () => {
    await renderImport();

    const totals = screen.getByRole('region', { name: 'Tổng theo cột của tệp' });
    const labels = within(totals)
      .getAllByRole('term')
      .map((term) => term.textContent);
    expect(labels).toEqual([
      'Lương',
      'Phụ cấp',
      'BHXH nhân viên',
      'BHYT nhân viên',
      'BHTN nhân viên',
      'Thuế thu nhập cá nhân',
      'Thực lĩnh',
      'BHXH công ty',
      'BHYT công ty',
      'BHTN công ty',
      'Kinh phí công đoàn',
      'Tạm ứng trừ lương',
      'Khoản trừ khác',
    ]);
    // 16 salaries from 12.000.000, 500.000 apart; one allowance of 1.000.000 each.
    expect(
      within(totals)
        .getAllByRole('definition')
        .map((amount) => amount.textContent),
    ).toEqual(expect.arrayContaining(['252.000.000', '16.000.000']));
  });

  it('lists the entries of the import, each a way to its own page (UC 4.16 bước 5)', async () => {
    const { router } = await renderImport();

    const entries = await screen.findByRole('region', { name: 'Bút toán của lần nhập' });
    expect(entries).toHaveTextContent('16 bút toán');
    const table = await within(entries).findByRole('table');
    const [header, first] = within(table).getAllByRole('row');
    expect(header).toHaveTextContent('Số bút toánNgàyDiễn giảiTổng tiền');
    // A draft has no number until the import is posted.
    expect(first).toHaveTextContent('Chưa có số30/09/2026Lương tháng 09/2026 NV-0001');
    expect(
      within(first as HTMLElement).getByRole('link', {
        name: 'Mở bút toán Lương tháng 09/2026 NV-0001',
      }),
    ).toHaveAttribute('href', '/ledger/entries/je-pi-2026-09-01');

    await userEvent.click(within(table).getByText('Lương tháng 09/2026 NV-0002'));

    expect(router.state.location.pathname).toBe('/ledger/entries/je-pi-2026-09-02');
  });

  it('names a posted entry by its number, and says who posted and cancelled the import', async () => {
    await renderImport('pi-2026-10');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bảng lương 10/2026');
    expect(screen.getByText(/^đã nhập 17 nhân viên$/)).toBeInTheDocument();
    expect(screen.getByText('Đã hủy')).toBeInTheDocument();
    expect(screen.getByText('Ghi sổ bởi Lê Minh Châu lúc 04/01/2027 16:25')).toBeInTheDocument();
    expect(screen.getByText('Hủy bởi Lê Minh Châu lúc 05/01/2027 08:50')).toBeInTheDocument();
    expect(
      screen.getByText('Lý do hủy: Nhập nhầm tệp bảng lương của tháng 11'),
    ).toBeInTheDocument();
    // Nobody was left out: neither the notice nor the card.
    expect(screen.queryByRole('region', { name: 'Nhân viên bị bỏ qua' })).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Mở bút toán BT-2026-00001' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-pi-2026-10-01',
    );
  });

  it('hides every amount and name from who may not see pay (QT-59 d)', async () => {
    server.use(
      http.get('*/payroll-imports/:id', () => HttpResponse.json(maskedPayrollImportDetailFixture)),
      http.get('*/payroll-imports/:id/entries', () =>
        HttpResponse.json(maskedPayrollImportEntryPageFixture),
      ),
    );
    await renderImport();

    const totals = screen.getByRole('region', { name: 'Tổng theo cột của tệp' });
    expect(totals).toHaveTextContent('Số tiền được ẩn vì bạn không có quyền xem lương cá nhân');
    expect(within(totals).queryByRole('term')).not.toBeInTheDocument();

    const entries = await screen.findByRole('region', { name: 'Bút toán của lần nhập' });
    const [, first] = within(await within(entries).findByRole('table')).getAllByRole('row');
    expect(first).toHaveTextContent(/^Chưa có số30\/09\/2026Dòng lương \(đã ẩn chi tiết\)Nháp$/);
  });

  it('pages through the entries, 50 a page', async () => {
    server.use(
      http.get('*/payroll-imports/:id/entries', ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
        return HttpResponse.json(composeEntries(120, page));
      }),
    );
    await renderImport();

    const entries = await screen.findByRole('region', { name: 'Bút toán của lần nhập' });
    await within(entries).findByText('Lương tháng 09/2026 NV-0001');
    expect(screen.getByText('Tổng số: 120 dòng')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));

    expect(await within(entries).findByText('Lương tháng 09/2026 NV-0051')).toBeInTheDocument();
  });

  it('saves the file the import was made from, for who may take files in (route 8.5)', async () => {
    const toUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:payroll');
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    await renderImport();

    await userEvent.click(screen.getByRole('button', { name: 'Tải tệp bang-luong-09-2026.xlsx' }));

    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(toUrl).toHaveBeenCalledWith(expect.any(Blob));
    expect(click.mock.contexts[0]).toHaveAttribute('download', 'bang-luong-09-2026.xlsx');
    vi.restoreAllMocks();
  });

  it('leaves the file name as text for who may only look', async () => {
    await renderImport('pi-2026-09', [EPermissionAction.View]);

    expect(screen.getByText('bang-luong-09-2026.xlsx')).not.toHaveRole('button');
    expect(screen.queryByRole('button', { name: /^Tải tệp/ })).not.toBeInTheDocument();
  });

  it('says when the file could not be read again', async () => {
    server.use(
      http.get('*/payroll-imports/:id/file', () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
      ),
    );
    await renderImport();

    await userEvent.click(screen.getByRole('button', { name: 'Tải tệp bang-luong-09-2026.xlsx' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('says the import is not found, with the way back to the list', async () => {
    signInWith(cells(EPermissionAction.View), mindraFixture);
    renderPage('pi-nope');

    expect(
      await screen.findByRole('heading', { name: 'Không tìm thấy lần nhập này ở Mindra' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Về danh sách lần nhập' })).toHaveAttribute(
      'href',
      '/ledger/payroll-imports',
    );
  });

  it('keeps the import from who may not look at the books', async () => {
    signInWith([], mindraFixture);

    await expectRefusedPage({
      routes,
      route: '/ledger/payroll-imports/pi-2026-09',
      sentence: REFUSAL,
    });
  });

  it('offers to read the import again when it could not be read', async () => {
    let calls = 0;
    server.use(
      http.get('*/payroll-imports/:id', () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 })
          : HttpResponse.json(payrollImportDraftDetailFixture);
      }),
    );
    signInWith(cells(EPermissionAction.View), mindraFixture);
    renderPage('pi-2026-09');

    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bảng lương 09/2026 — kết quả nhập' }),
    ).toBeInTheDocument();
  });

  it('keeps the rest of the page when only the entries could not be read', async () => {
    server.use(
      http.get('*/payroll-imports/:id/entries', () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
      ),
    );
    await renderImport();

    const entries = screen.getByRole('region', { name: 'Bút toán của lần nhập' });
    expect(await within(entries).findByRole('alert')).toBeInTheDocument();
    expect(within(entries).getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Nhân viên bị bỏ qua' })).toBeInTheDocument();
  });
});
