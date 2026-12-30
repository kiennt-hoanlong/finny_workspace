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
  payrollImportNobodyDetailFixture,
  payrollImportPartlyPostedDetailFixture,
  payrollImportPostedDetailFixture,
  payrollImportRefusalFixtures,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { routes } from '../router';
import { PayrollImportPage } from './payroll-import-page';

import type {
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPayrollImportEntryAmounts,
} from '@finny/shared';
import type { Sheet } from 'write-excel-file/browser';

import type { IPaginatedResponse } from '@/lib';

const writer = vi.hoisted(() => {
  const toFile = vi.fn<(fileName: string) => Promise<void>>(() => Promise.resolve());
  const writeXlsxFile = vi.fn<(sheets: Sheet<Blob>[]) => { toFile: typeof toFile }>(() => ({
    toFile,
  }));
  return { toFile, writeXlsxFile };
});

vi.mock('write-excel-file/browser', () => ({ default: writer.writeXlsxFile }));

const { View, Create, Update, Post } = EPermissionAction;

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
const renderImport = async (id = 'pi-2026-09', actions: EPermissionAction[] = [View, Create]) => {
  signInWith(cells(...actions), mindraFixture);
  const view = renderPage(id);
  await screen.findByRole('heading', { level: 1 });
  return view;
};

/** Answers the import with `detail`, whatever the address names. */
const serveImport = (detail: IPayrollImportDetail): void =>
  server.use(http.get('*/payroll-imports/:id', () => HttpResponse.json(detail)));

/** The line under the title: the file, how many employees it gave, where the import stands. */
const getSummary = (fileName: string): HTMLElement | null =>
  screen.getByText(fileName).closest('p');

/** The card of the entries, once they are read. */
const findEntries = async (title: string): Promise<HTMLElement> => {
  const card = await screen.findByRole('region', { name: title });
  await within(card).findByRole('table');
  return card;
};

/** The rows under the header of the table of a card, as they read. */
const readRows = (card: HTMLElement): (string | null)[] => {
  const [, ...rows] = within(within(card).getByRole('table')).getAllByRole('row');
  return rows.map((row) => row.textContent);
};

/** The titles of the cards of the page, from the top. */
const listCards = (): (string | null)[] =>
  screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent);

/** `count` entries of 09/2026, the import of the design, one an employee. */
const composeEntries = (count: number, page = 1): IPaginatedResponse<IPayrollImportEntry> => {
  const [first] = composePayrollImportEntryPage(payrollImportDraftDetailFixture).items;
  if (!first) throw new Error('the import of 09/2026 has entries');
  const items = Array.from({ length: Math.min(50, count - (page - 1) * 50) }, (_, index) => {
    const no = (page - 1) * 50 + index + 1;
    const code = `NV-${String(no).padStart(4, '0')}`;
    return {
      ...first,
      id: `je-${page}-${index}`,
      employee: { id: `emp-${code}`, code, name: `Nhân viên ${no}` },
    };
  });
  return {
    items,
    meta: { page, limit: 50, total: count, totalPages: Math.ceil(count / 50) },
  };
};

describe('PayrollImportPage', () => {
  afterEach(() => vi.clearAllMocks());

  it('shows what the file made as the design draws it (Figma 1665:235390)', async () => {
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
    expect(getSummary('bang-luong-09-2026.xlsx')).toHaveTextContent(
      // The dots between the parts are drawn by the style sheet.
      'bang-luong-09-2026.xlsxđã nhập 16 nhân viên, bỏ qua 2 nhân viênNháp',
    );
    // What is to be checked one by one, then the totals to hold against the file.
    expect(listCards()).toEqual([
      'Bút toán Nháp của lần nhập',
      'Nhân viên bị bỏ qua',
      'Tổng theo cột của tệp',
    ]);
  });

  it('lists a draft an employee, and what they add up to (UC 4.16 bước 4)', async () => {
    const { router } = await renderImport();

    const card = await findEntries('Bút toán Nháp của lần nhập');
    expect(card).toHaveTextContent('16 bút toán');
    expect(within(card).getAllByRole('row')[0]).toHaveTextContent(
      'Bút toánNhân viênLươngPhụ cấpBảo hiểm NVThuế TNCNThực lĩnhTrạng thái',
    );
    const rows = readRows(card);
    expect(rows).toHaveLength(17);
    // A draft has no number until it is posted.
    expect(rows[0]).toBe(
      'Chưa có sốNV-0001 · Nguyễn Hoàng Anh12.000.0001.000.0001.260.000011.740.000Nháp',
    );
    expect(rows[16]).toBe('Tổng16 bút toán252.000.00016.000.00026.460.0001.125.000239.415.000');
    expect(
      within(card).getByRole('link', {
        name: 'Chưa có số, mở bút toán NV-0001 · Nguyễn Hoàng Anh',
      }),
    ).toHaveAttribute('href', '/ledger/entries/je-pi-2026-09-01');

    await userEvent.click(within(card).getByText('NV-0002 · Trần Minh Đức'));

    expect(router.state.location.pathname).toBe('/ledger/entries/je-pi-2026-09-02');
  });

  it('says of each employee left out everything wrong with the row (UC 4.16, 2b to 2g)', async () => {
    await renderImport();

    const card = screen.getByRole('region', { name: 'Nhân viên bị bỏ qua' });
    expect(card).toHaveTextContent('2 nhân viên');
    expect(within(card).getAllByRole('row')[0]).toHaveTextContent('Mã nhân viênChức danhLý do');
    // A code the company has no record of has no job title.
    expect(readRows(card)).toEqual([
      'NV-0031—Dòng 9 của tệp: mã nhân viên NV-0031 không có hồ sơ ở Mindra, đã bỏ qua. Hãy nhờ người giữ vai trò Nhân sự thêm hồ sơ nhân viên ở phần Quản trị rồi nhập lại dòng này',
      'NV-0012Nhân viên khoDòng 14 của tệp: tháng lương 08/2026 khác tháng đã chọn 09/2026, đã bỏ qua. Hãy sửa tháng lương trong tệp hoặc chọn đúng thángDòng 14 của tệp: tài khoản chi phí 6429 không dùng được, đã bỏ qua. Hãy chọn tài khoản chi phí hoặc tài sản chi tiết nhất đang dùng',
    ]);
    expect(within(card).getAllByText(/^Dòng 14 của tệp: /)).toHaveLength(2);
  });

  it('saves the rows left out with what is wrong with each, to take in again', async () => {
    await renderImport('pi-2026-09', [View, Post]);

    await userEvent.click(screen.getByRole('button', { name: 'Tải tệp lỗi' }));

    await waitFor(() =>
      expect(writer.toFile).toHaveBeenCalledWith('Dong-loi-bang-luong-09-2026.xlsx'),
    );
    const valueOf = (value: string): unknown => expect.objectContaining({ value });
    expect(writer.writeXlsxFile.mock.calls[0]?.[0]).toMatchObject([
      {
        sheet: 'Dòng lỗi',
        data: [
          expect.arrayContaining([valueOf('Mã nhân viên'), valueOf('Phòng ban'), valueOf('Lỗi')]),
          expect.arrayContaining([
            valueOf('NV-0031'),
            valueOf(
              'Dòng 9 của tệp: mã nhân viên NV-0031 không có hồ sơ ở Mindra, đã bỏ qua. Hãy nhờ người giữ vai trò Nhân sự thêm hồ sơ nhân viên ở phần Quản trị rồi nhập lại dòng này',
            ),
          ]),
          expect.arrayContaining([
            valueOf('NV-0012'),
            valueOf(
              [
                'Dòng 14 của tệp: tháng lương 08/2026 khác tháng đã chọn 09/2026, đã bỏ qua. Hãy sửa tháng lương trong tệp hoặc chọn đúng tháng',
                'Dòng 14 của tệp: tài khoản chi phí 6429 không dùng được, đã bỏ qua. Hãy chọn tài khoản chi phí hoặc tài sản chi tiết nhất đang dùng',
              ].join('\n'),
            ),
          ]),
        ],
      },
    ]);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says when the rows left out could not be read, then when their file was not written', async () => {
    server.use(
      http.post(
        '*/payroll-imports/:id/error-rows',
        () => HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
        { once: true },
      ),
    );
    await renderImport();
    const card = within(screen.getByRole('region', { name: 'Nhân viên bị bỏ qua' }));

    await userEvent.click(card.getByRole('button', { name: 'Tải tệp lỗi' }));

    expect(await card.findByRole('alert')).toHaveTextContent('Đã có lỗi xảy ra. Vui lòng thử lại.');
    expect(writer.toFile).not.toHaveBeenCalled();

    writer.toFile.mockRejectedValueOnce(new Error('disk full'));
    await userEvent.click(await card.findByRole('button', { name: 'Tải tệp lỗi' }));

    expect(await card.findByText('Không tạo được tệp. Hãy thử lại')).toHaveRole('alert');
  });

  it('says so when nobody of the file was taken in (UC 4.16, 3a; Figma 1680:308500)', async () => {
    serveImport(payrollImportNobodyDetailFixture);
    await renderImport('pi-2026-07', [View, Create, Post]);

    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent(
      'Tất cả 2 nhân viên của tệp đã bị bỏ qua, chưa có bút toán Nháp nào',
    );
    expect(notice).toHaveTextContent('Hãy sửa tệp theo lý do ở danh sách rồi nhập lại');
    expect(getSummary('bang-luong-07-2026.xlsx')).toHaveTextContent(
      'bang-luong-07-2026.xlsxđã nhập 0 nhân viên, bỏ qua 2 nhân viênChưa có bút toán nháp',
    );
    // No entry to open and no total to hold against the file.
    expect(listCards()).toEqual(['Nhân viên bị bỏ qua']);
    expect(readRows(screen.getByRole('region', { name: 'Nhân viên bị bỏ qua' }))).toEqual([
      '——Dòng 2 của tệp: chưa có mã nhân viên, đã bỏ qua. Hãy điền mã nhân viên',
      'NV-0002Kế toán viênDòng 3 của tệp: thực lĩnh 19.800.000 khác lương cộng phụ cấp trừ bảo hiểm, thuế, tạm ứng và khoản trừ khác là 19.780.000, đã bỏ qua. Hãy sửa số',
    ]);
    expect(screen.getByRole('button', { name: 'Xóa lần nhập' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ghi sổ lần nhập' })).not.toBeInTheDocument();
  });

  it('says when every draft of the import was deleted on its own page', async () => {
    serveImport({ ...payrollImportDraftDetailFixture, entryCount: 0, draftCount: 0 });
    await renderImport('pi-2026-09', [View, Create, Post]);

    expect(getSummary('bang-luong-09-2026.xlsx')).toHaveTextContent(
      'đã nhập 16 nhân viên, bỏ qua 2 nhân viênNháp, không còn bút toán',
    );
    expect(listCards()).toEqual(['Nhân viên bị bỏ qua', 'Tổng theo cột của tệp']);
    expect(screen.getByRole('button', { name: 'Xóa lần nhập' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ghi sổ lần nhập' })).not.toBeInTheDocument();
  });

  it('reminds that a file of entries owes pay for the month too (UC 4.16 bước 4)', async () => {
    const reminder = 'Tháng này đã có lương nhập bù, kiểm để tránh ghi hai lần';
    serveImport({ ...payrollImportDraftDetailFixture, hasEntryImport: true });
    const { unmount } = await renderImport('pi-2026-09', [View, Create, Post]);

    expect(screen.getByText(reminder)).toBeInTheDocument();
    // It stops nothing.
    expect(screen.getByRole('button', { name: 'Ghi sổ lần nhập' })).toBeEnabled();
    unmount();

    // The backend of the release before says nothing of it.
    const { hasEntryImport: _left, ...before } = payrollImportDraftDetailFixture;
    server.use(http.get('*/payroll-imports/:id', () => HttpResponse.json(before)));
    await renderImport();

    expect(screen.queryByText(reminder)).not.toBeInTheDocument();
  });

  it('totals each amount column of the file, in the order of the template (UC 4.16 bước 4)', async () => {
    await renderImport();

    const card = within(screen.getByRole('region', { name: 'Tổng theo cột của tệp' }));
    const labels = card.getAllByRole('term').map((term) => term.textContent);
    const totals = card.getAllByRole('definition').map((amount) => amount.textContent);
    expect(labels.map((label, index) => `${label}: ${totals[index]}`)).toEqual([
      'Lương: 252.000.000',
      'Phụ cấp: 16.000.000',
      'BHXH nhân viên: 20.160.000',
      'BHYT nhân viên: 3.780.000',
      'BHTN nhân viên: 2.520.000',
      'Thuế thu nhập cá nhân: 1.125.000',
      'Thực lĩnh: 239.415.000',
      'BHXH pháp nhân: 44.100.000',
      'BHYT pháp nhân: 7.560.000',
      'BHTN pháp nhân: 2.520.000',
      'Kinh phí công đoàn: 5.040.000',
      'Tạm ứng trừ lương: 1.000.000',
      'Khoản trừ khác: 0',
    ]);
  });

  it('tells how much of an import posted in part is left (UC 4.16, 5a)', async () => {
    await renderImport('pi-2026-11');

    expect(getSummary('bang-luong-11-2026.xlsx')).toHaveTextContent(
      'bang-luong-11-2026.xlsxđã nhập 18 nhân viênĐã ghi sổ 16 bút toán, còn 2 bút toán Nháp',
    );
    expect(screen.getByText('Ghi sổ bởi Lê Minh Châu lúc 05/01/2027 09:58')).toBeInTheDocument();
    const rows = readRows(await findEntries('Bút toán của lần nhập'));
    // The drafts take no number: the entries after them follow on.
    expect(rows[1]).toMatch(/^BT-2026-00019NV-0002 · Trần Minh Đức.*Đã ghi sổ$/);
    expect(rows[2]).toBe(
      'Chưa có sốNV-0003 · Lê Thị Hạnh13.000.0001.000.0001.365.000011.635.000Nháp',
    );
    expect(rows[3]).toMatch(/^BT-2026-00020NV-0004 · Phạm Quốc Huy.*Đã ghi sổ$/);
    expect(rows[18]).toBe('Tổng18 bút toán292.500.00018.000.00030.712.5001.650.000277.137.500');
  });

  it('lists the rows to complete before they are posted, each a way to its draft (UC 4.16, 2j and 2k)', async () => {
    await renderImport('pi-2026-11');

    const card = screen.getByRole('region', { name: 'Dòng cần bổ sung trước khi ghi sổ' });
    expect(card).toHaveTextContent('2 dòng');
    expect(within(card).getAllByRole('row')[0]).toHaveTextContent(
      'Bút toánDòng của tệpCần bổ sung',
    );
    expect(readRows(card)).toEqual([
      'Nháp · NV-00034Dòng 4 của tệp: tài khoản chi phí 6421 bắt buộc phòng ban mà ô Phòng ban để trống. Hãy điền mã phòng ban trước khi ghi sổ',
      'Nháp · NV-00078Dòng 8 của tệp: phòng ban KTX không dùng được. Hãy điền mã phòng ban đang dùng ở FIN-01 trước khi ghi sổ',
    ]);
    expect(within(card).getByRole('link', { name: 'Nháp · NV-0003' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-pi-2026-11-03',
    );
    // "Đã kiểm, bỏ dấu" is for who may edit a draft.
    expect(within(card).queryByRole('button')).not.toBeInTheDocument();
  });

  it('takes the mark off a row that may go without its department (UC 4.16, 2k)', async () => {
    const dismissed: unknown[] = [];
    const { marks } = payrollImportPartlyPostedDetailFixture;
    server.use(
      http.get('*/payroll-imports/:id', () =>
        HttpResponse.json({
          ...payrollImportPartlyPostedDetailFixture,
          marks: marks.filter(({ entryId }) => !dismissed.includes(entryId)),
        }),
      ),
      http.post('*/payroll-imports/:id/entries/:entryId/dismiss-mark', ({ params }) => {
        dismissed.push(params.entryId);
        return undefined;
      }),
    );
    await renderImport('pi-2026-11', [View, Update]);

    const card = screen.getByRole('region', { name: 'Dòng cần bổ sung trước khi ghi sổ' });
    // The account of row 4 asks for a department: only the draft can be put right.
    expect(within(card).getAllByRole('button')).toHaveLength(1);
    await userEvent.click(
      within(card).getByRole('button', { name: 'Đã kiểm, bỏ dấu dòng 8 của tệp' }),
    );

    await waitFor(() => expect(readRows(card)).toHaveLength(1));
    expect(card).toHaveTextContent('1 dòng');
    expect(within(card).queryByRole('button')).not.toBeInTheDocument();
    expect(dismissed).toEqual(['je-pi-2026-11-07']);
  });

  it('goes on to the next mark once one is taken off, and says which was', async () => {
    const [, mark] = payrollImportPartlyPostedDetailFixture.marks;
    if (!mark) throw new Error('No mark that can be taken off');
    const marks = [8, 9, 10].map((lineNo) => ({ ...mark, entryId: `je-${lineNo}`, lineNo }));
    const dismissed: unknown[] = [];
    server.use(
      http.get('*/payroll-imports/:id', () =>
        HttpResponse.json({
          ...payrollImportPartlyPostedDetailFixture,
          marks: marks.filter(({ entryId }) => !dismissed.includes(entryId)),
        }),
      ),
      http.post('*/payroll-imports/:id/entries/:entryId/dismiss-mark', ({ params }) => {
        dismissed.push(params.entryId);
        return undefined;
      }),
    );
    await renderImport('pi-2026-11', [View, Update]);
    const buttonOf = (lineNo: number) =>
      screen.getByRole('button', { name: `Đã kiểm, bỏ dấu dòng ${lineNo} của tệp` });

    await userEvent.click(buttonOf(8));

    expect(await screen.findByText('Đã bỏ dấu dòng 8 của tệp')).toBeInTheDocument();
    await waitFor(() => expect(buttonOf(9)).toHaveFocus());

    // The last of the list goes: the one before it is the nearest.
    await userEvent.click(buttonOf(10));

    expect(await screen.findByText('Đã bỏ dấu dòng 10 của tệp')).toBeInTheDocument();
    await waitFor(() => expect(buttonOf(9)).toHaveFocus());
  });

  it('says why a mark was not taken off, and reads the import again', async () => {
    let reads = 0;
    const { status, body } = payrollImportRefusalFixtures.stale;
    server.use(
      http.get('*/payroll-imports/:id', () => {
        reads += 1;
        return undefined;
      }),
      http.post('*/payroll-imports/:id/entries/:entryId/dismiss-mark', () =>
        HttpResponse.json(body, { status }),
      ),
    );
    await renderImport('pi-2026-11', [View, Update]);

    await userEvent.click(screen.getByRole('button', { name: 'Đã kiểm, bỏ dấu dòng 8 của tệp' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    );
    await waitFor(() => expect(reads).toBe(2));
  });

  it('names a posted entry by its number, and says who posted and cancelled the import', async () => {
    await renderImport('pi-2026-10');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bảng lương 10/2026');
    expect(getSummary('bang-luong-10-2026.xlsx')).toHaveTextContent(
      'bang-luong-10-2026.xlsxđã nhập 17 nhân viênĐã hủy',
    );
    expect(screen.getByText('Ghi sổ bởi Lê Minh Châu lúc 04/01/2027 16:25')).toBeInTheDocument();
    expect(screen.getByText('Hủy bởi Lê Minh Châu lúc 05/01/2027 08:50')).toBeInTheDocument();
    expect(
      screen.getByText('Lý do hủy: Nhập nhầm tệp bảng lương của tháng 11'),
    ).toBeInTheDocument();
    // Nobody was left out.
    expect(listCards()).toEqual(['Bút toán của lần nhập', 'Tổng theo cột của tệp']);
    expect(await screen.findByRole('link', { name: 'Mở bút toán BT-2026-00001' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-pi-2026-10-01',
    );
  });

  it('leaves a dash for what an import made before v0.4.0 did not keep', async () => {
    const amounts: IPayrollImportEntryAmounts = {
      salary: null,
      allowance: null,
      employeeInsurance: 1_260_000,
      personalIncomeTax: 0,
      netPay: 11_740_000,
    };
    const { items } = composePayrollImportEntryPage(payrollImportPostedDetailFixture);
    serveImport({
      ...payrollImportPostedDetailFixture,
      employeeCount: 1,
      entryCount: 1,
      entryTotals: amounts,
      skippedCount: 1,
      skipped: [
        {
          lineNo: 5,
          employeeCode: '',
          jobTitle: null,
          reasons: [{ code: EPayrollImportSkipReason.EmployeeNotFound }],
        },
      ],
    });
    server.use(
      http.get('*/payroll-imports/:id/entries', () =>
        HttpResponse.json({
          items: items.slice(0, 1).map((entry) => ({ ...entry, lineNo: null, amounts })),
          meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
        }),
      ),
    );
    await renderImport('pi-2026-12');

    expect(readRows(await findEntries('Bút toán của lần nhập'))).toEqual([
      'BT-2026-00036NV-0001 · Nguyễn Hoàng Anh——1.260.000011.740.000Đã ghi sổ',
      'Tổng1 bút toán——1.260.000011.740.000',
    ]);
    // It said of an empty cell that the company has no such employee.
    expect(readRows(screen.getByRole('region', { name: 'Nhân viên bị bỏ qua' }))).toEqual([
      '——Dòng 5 của tệp: chưa có mã nhân viên, đã bỏ qua. Hãy điền mã nhân viên',
    ]);
  });

  it('hides every amount and name from who may not see pay (UC 4.16, 1a)', async () => {
    serveImport(maskedPayrollImportDetailFixture);
    server.use(
      http.get('*/payroll-imports/:id/entries', () =>
        HttpResponse.json(maskedPayrollImportEntryPageFixture),
      ),
    );
    await renderImport();

    const totals = screen.getByRole('region', { name: 'Tổng theo cột của tệp' });
    expect(totals).toHaveTextContent('Số tiền được ẩn vì bạn không có quyền xem lương cá nhân');
    expect(within(totals).queryByRole('term')).not.toBeInTheDocument();

    const rows = readRows(await findEntries('Bút toán Nháp của lần nhập'));
    // No total under them either.
    expect(rows).toHaveLength(16);
    expect(new Set(rows)).toEqual(new Set(['Chưa có sốNhân viên (đã ẩn)Nháp']));
  });

  it('pages through the entries, 50 a page', async () => {
    server.use(
      http.get('*/payroll-imports/:id/entries', ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
        return HttpResponse.json(composeEntries(120, page));
      }),
    );
    await renderImport();

    const entries = await findEntries('Bút toán Nháp của lần nhập');
    expect(within(entries).getByText('NV-0001 · Nhân viên 1')).toBeInTheDocument();
    expect(screen.getByText('Tổng số: 120 dòng')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));

    expect(await within(entries).findByText('NV-0051 · Nhân viên 51')).toBeInTheDocument();
  });

  it('saves the file the import was made from, for who may take one in (route 8.5)', async () => {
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
    await renderImport('pi-2026-09', [View]);

    expect(screen.getByText('bang-luong-09-2026.xlsx')).not.toHaveRole('button');
    // Neither the file nor its rows left out: both say what each person is paid.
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
    signInWith(cells(View), mindraFixture);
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
    signInWith(cells(View), mindraFixture);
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

    const entries = screen.getByRole('region', { name: 'Bút toán Nháp của lần nhập' });
    expect(await within(entries).findByRole('alert')).toBeInTheDocument();
    expect(within(entries).getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Nhân viên bị bỏ qua' })).toBeInTheDocument();
  });
});
