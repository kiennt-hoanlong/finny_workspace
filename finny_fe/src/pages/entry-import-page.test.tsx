import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { ENTRY_IMPORT_ROUTE } from '@/features/journal';
import {
  composeEntryImportEntryPage,
  entryImportDraftDetailFixture,
  entryImportPartlyPostedDetailFixture,
  expectRefusedPage,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { routes } from '../router';
import { EntryImportPage } from './entry-import-page';

import type { IEntryImportDetail, IEntryImportListEntry } from '@finny/shared';

import type { IPaginatedResponse, TWorkbookSheet } from '@/lib';

/** In place of the writer, which needs a browser to save its file. */
const writer = vi.hoisted(() => {
  const toFile = vi.fn<(fileName: string) => Promise<void>>(() => Promise.resolve());
  const writeXlsxFile = vi.fn<(sheets: TWorkbookSheet[]) => { toFile: typeof toFile }>(() => ({
    toFile,
  }));
  return { toFile, writeXlsxFile };
});

vi.mock('write-excel-file/browser', () => ({ default: writer.writeXlsxFile }));

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const REFUSAL = 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên';
const FILE_NAME = 'so-nhat-ky-chung-07-2025.xlsx';

const renderPage = (id: string, searchParams = '') =>
  renderWithProviders(
    <Routes>
      <Route element={<EntryImportPage />} path={ENTRY_IMPORT_ROUTE} />
      <Route element={null} path="*" />
    </Routes>,
    {
      locale: 'vi',
      route: `/ledger/entry-imports/${id}${searchParams}`,
      searchParams,
      hasUrlMemory: true,
    },
  );

/** The page of an import as someone who may see it and take files in sees it, once it is read. */
const renderImport = async (
  id = 'ei-2025-07',
  actions: EPermissionAction[] = [EPermissionAction.View, EPermissionAction.Create],
) => {
  signInWith(cells(...actions), mindraFixture);
  const view = renderPage(id);
  await screen.findByRole('heading', { level: 1 });
  return view;
};

/** Answers with the import of 07/2025 changed by `over`, and with its entries. */
const answerImport = (over: Partial<IEntryImportDetail>): void => {
  const detail = { ...entryImportDraftDetailFixture, ...over };
  server.use(
    http.get('*/entry-imports/ei-2025-07', () => HttpResponse.json(detail)),
    http.get('*/entry-imports/ei-2025-07/entries', () =>
      HttpResponse.json(composeEntryImportEntryPage(detail)),
    ),
  );
};

/** Page `page` of `count` entries, one a row of the file. */
const composeEntries = (count: number, page = 1): IPaginatedResponse<IEntryImportListEntry> => {
  const [first] = composeEntryImportEntryPage(entryImportDraftDetailFixture).items;
  if (!first) throw new Error('the import of 07/2025 has entries');
  const items = Array.from({ length: Math.min(50, count - (page - 1) * 50) }, (_, index) => {
    const no = (page - 1) * 50 + index + 1;
    return { ...first, id: `je-${no}`, rowNo: no + 1, description: `Chứng từ thứ ${no}` };
  });
  return {
    items,
    meta: { page, limit: 50, total: count, totalPages: Math.ceil(count / 50) },
  };
};

const rowsOf = (region: HTMLElement): (string | null)[] =>
  within(within(region).getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.textContent);

describe('EntryImportPage', () => {
  it('shows what the file made as the design draws it (design 4.17 bước 4)', async () => {
    await renderImport();

    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(breadcrumb).toHaveTextContent(`Kế toán${FILE_NAME}`);
    expect(
      screen.getByRole('heading', { level: 1, name: `${FILE_NAME} — bút toán Nháp` }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `Tải tệp ${FILE_NAME}` }).closest('p'),
    ).toHaveTextContent(
      // The dots between the parts are drawn by the style sheet.
      `${FILE_NAME}Kỳ 07/2025đã nhập 3 chứng từ, bỏ qua 1 chứng từNháp`,
    );

    const entries = await screen.findByRole('region', { name: 'Bút toán Nháp của lần nhập' });
    await within(entries).findByRole('table');
    expect(entries).toHaveTextContent('2 bút toán');
    expect(within(entries).getAllByRole('row')[0]).toHaveTextContent(
      'Số bút toánSố chứng từNgàyDiễn giảiTổng tiềnTrạng thái',
    );
    expect(rowsOf(entries)).toEqual([
      'Chưa có sốPC0000101/07/2025Chi tiền thuê văn phòng đợt 15.000.000Nháp',
      'Chưa có sốPC0000202/07/2025Chi tiền thuê văn phòng đợt 210.000.000Nháp',
      // Of the whole import, to hold against the file.
      'Tổng2 bút toánTổng Nợ 55.000.000 · Tổng Có 55.000.00055.000.000',
    ]);

    const merged = screen.getByRole('region', {
      name: 'Chứng từ đã gộp vào bút toán Nháp đã có',
    });
    expect(rowsOf(merged)).toEqual(['PC000045–7Nháp · PC000049.000.000', 'Tổng9.000.000']);
    expect(within(merged).getByRole('link', { name: 'Nháp · PC00004' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-draft-pc4',
    );

    const skipped = screen.getByRole('region', { name: 'Chứng từ bị bỏ qua' });
    expect(rowsOf(skipped)).toEqual([
      'PC000034Chứng từ PC00003 (dòng 4 của tệp) bị bỏ qua: số tiền không hợp lệ. Số tiền phải lớn hơn 0 và là số đồng nguyên',
      'Tổng tiền của chứng từ bị bỏ qua: 0, chưa gồm 1 chứng từ có số tiền không đọc được',
    ]);
  });

  it('opens an entry from its row, by the link or by a click anywhere on the row', async () => {
    const { router } = await renderImport();
    const table = await within(
      await screen.findByRole('region', { name: 'Bút toán Nháp của lần nhập' }),
    ).findByRole('table');

    expect(
      within(table).getByRole('link', { name: 'Chưa có số, mở bút toán PC00001' }),
    ).toHaveAttribute('href', '/ledger/entries/je-ei-2025-07-1');

    await userEvent.click(within(table).getByText('Chi tiền thuê văn phòng đợt 2'));

    expect(router.state.location.pathname).toBe('/ledger/entries/je-ei-2025-07-2');
  });

  it.each([
    {
      id: 'ei-2025-08',
      title: 'so-nhat-ky-chung-08-2025.xlsx — bút toán Nháp',
      line: 'so-nhat-ky-chung-08-2025.xlsxKỳ 08/2025 – 09/2025đã nhập 3 chứng từĐã ghi sổ 2 bút toán, còn 1 bút toán Nháp',
      first: 'BT-2025-00001PC0000101/08/2025Chi tiền thuê văn phòng đợt 15.000.000Đã ghi sổ',
    },
    {
      id: 'ei-2025-10',
      title: 'so-nhat-ky-chung-10-2025.xlsx — bút toán',
      line: 'so-nhat-ky-chung-10-2025.xlsxKỳ 10/2025đã nhập 2 chứng từĐã ghi sổ',
      first: 'BT-2025-00001PC0000101/10/2025Chi tiền thuê văn phòng đợt 15.000.000Đã ghi sổ',
    },
    {
      id: 'ei-2025-11',
      title: 'so-nhat-ky-chung-11-2025.xlsx — bút toán',
      line: 'so-nhat-ky-chung-11-2025.xlsxKỳ 11/2025đã nhập 2 chứng từĐã hủy',
      first: 'BT-2025-00001PC0000101/11/2025Chi tiền thuê văn phòng đợt 15.000.000Đã hủy',
    },
  ])('says where the import stands ($title)', async ({ id, title, line, first }) => {
    await renderImport(id);

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Tải tệp / }).closest('p')).toHaveTextContent(line);
    const entries = await screen.findByRole('region', { name: 'Bút toán của lần nhập' });
    await within(entries).findByRole('table');
    expect(rowsOf(entries)[0]).toBe(first);
  });

  it('gives no number once each entry in the books was cancelled by itself (1307-q2)', async () => {
    server.use(
      http.get('*/entry-imports/:id', () =>
        HttpResponse.json({ ...entryImportPartlyPostedDetailFixture, postedCount: 0 }),
      ),
    );
    await renderImport('ei-2025-08');

    expect(screen.getByRole('button', { name: /^Tải tệp / }).closest('p')).toHaveTextContent(
      /Đã ghi sổ một phần$/,
    );
  });

  it('says who cancelled the import, when and why (d9)', async () => {
    await renderImport('ei-2025-11');

    expect(screen.getByText('Hủy bởi Trần Thị Bình lúc 10/01/2027 08:50')).toBeInTheDocument();
    expect(screen.getByText('Lý do hủy: Nhập nhầm tệp của Orbis')).toBeInTheDocument();
  });

  it('says that every document was left out, and has no entries to show (UC 4.17 3a)', async () => {
    const [skipped] = entryImportDraftDetailFixture.skipped;
    if (!skipped) throw new Error('the import of 07/2025 left a document out');
    answerImport({
      entryCount: 0,
      draftCount: 0,
      documentCount: 2,
      merged: [],
      skipped: [skipped, { ...skipped, documentNumber: 'PC00004', rowNos: [5] }],
    });
    await renderImport();

    expect(screen.getByRole('heading', { level: 1, name: FILE_NAME })).toBeInTheDocument();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(
      'Tất cả 2 chứng từ của tệp đã bị bỏ qua, chưa có bút toán Nháp nào',
    );
    expect(alert).toHaveTextContent('Hãy sửa tệp theo lý do ở danh sách rồi nhập lại');
    expect(screen.queryByRole('region', { name: /^Bút toán/ })).not.toBeInTheDocument();
  });

  it('says so of the only document of a file', async () => {
    const { skipped } = entryImportDraftDetailFixture;
    answerImport({ entryCount: 0, draftCount: 0, documentCount: 1, merged: [], skipped });
    await renderImport();

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Chứng từ duy nhất của tệp đã bị bỏ qua, chưa có bút toán Nháp nào',
    );
  });

  it('says that an import has no entry of its own once all of it was merged', async () => {
    const [merged] = entryImportDraftDetailFixture.merged;
    if (!merged) throw new Error('the import of 07/2025 merged a document');
    answerImport({
      entryCount: 0,
      draftCount: 0,
      documentCount: 1,
      skipped: [],
      merged: [{ ...merged, entry: null }],
    });
    await renderImport();

    expect(screen.getByRole('heading', { level: 1, name: FILE_NAME })).toBeInTheDocument();
    expect(await screen.findByText('Lần nhập không có bút toán nào')).toBeInTheDocument();
    // The draft was deleted on its own page since.
    expect(screen.getByText('Bút toán nhận đã bị xóa')).toBeInTheDocument();
  });

  it('warns that the month has imported payroll too (UC 4.17 luồng thay thế, QT nhắc trùng lương)', async () => {
    answerImport({ hasPayrollImport: true });
    await renderImport();

    expect(
      screen.getByText('Tháng này đã có lương nhập bù, kiểm để tránh ghi hai lần'),
    ).toBeInTheDocument();
  });

  it('keeps the amounts from who may not see what people are paid (QT-59 d)', async () => {
    const [merged] = entryImportDraftDetailFixture.merged;
    if (!merged) throw new Error('the import of 07/2025 merged a document');
    answerImport({
      payrollMasked: true,
      totalAmount: null,
      merged: [{ ...merged, totalAmount: null }],
    });
    await renderImport();

    const entries = await screen.findByRole('region', { name: 'Bút toán Nháp của lần nhập' });
    await within(entries).findByRole('table');
    expect(rowsOf(entries)).toEqual([
      'Chưa có sốPC0000101/07/2025Chi tiền thuê văn phòng đợt 1Nháp',
      'Chưa có sốPC0000202/07/2025Chi tiền thuê văn phòng đợt 2Nháp',
      'Tổng2 bút toán',
    ]);
    expect(
      rowsOf(screen.getByRole('region', { name: 'Chứng từ đã gộp vào bút toán Nháp đã có' })),
    ).toEqual(['PC000045–7Nháp · PC00004', 'Tổng']);
    expect(screen.queryByText(/^Tổng tiền của chứng từ bị bỏ qua/)).not.toBeInTheDocument();
  });

  it('pages the entries, with the totals of the import on every page', async () => {
    server.use(
      http.get('*/entry-imports/ei-2025-07/entries', ({ request }) =>
        HttpResponse.json(
          composeEntries(51, Number(new URL(request.url).searchParams.get('page') ?? 1)),
        ),
      ),
    );
    await renderImport();
    const entries = await screen.findByRole('region', { name: 'Bút toán Nháp của lần nhập' });
    await within(entries).findByText('Chứng từ thứ 50');
    expect(entries).toHaveTextContent('51 bút toán');

    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));

    expect(await screen.findByText('Chứng từ thứ 51')).toBeInTheDocument();
    expect(screen.queryByText('Chứng từ thứ 50')).not.toBeInTheDocument();
    expect(screen.getByText('Tổng Nợ 55.000.000 · Tổng Có 55.000.000')).toBeInTheDocument();
  });

  it('keeps the rest of the page when the entries could not be read', async () => {
    server.use(
      http.get(
        '*/entry-imports/ei-2025-07/entries',
        () => HttpResponse.json({ code: 'INTERNAL' }, { status: 500 }),
        { once: true },
      ),
    );
    await renderImport();

    const entries = await screen.findByRole('region', { name: 'Bút toán Nháp của lần nhập' });
    expect(await within(entries).findByRole('alert')).toHaveTextContent(
      'Đã có lỗi xảy ra. Vui lòng thử lại.',
    );
    expect(screen.getByRole('region', { name: 'Chứng từ bị bỏ qua' })).toBeInTheDocument();

    await userEvent.click(within(entries).getByRole('button', { name: 'Thử lại' }));

    expect(await within(entries).findByRole('table')).toBeInTheDocument();
  });

  describe('the file of the import', () => {
    beforeEach(() => {
      writer.toFile.mockClear();
      writer.writeXlsxFile.mockClear();
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    const watchDownloads = () => {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file');
      return vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    };

    it('is saved again under its name', async () => {
      const click = watchDownloads();
      await renderImport();

      await userEvent.click(screen.getByRole('button', { name: `Tải tệp ${FILE_NAME}` }));

      await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
      expect(click.mock.contexts[0]).toHaveAttribute('download', FILE_NAME);
    });

    it('is saved with the rows left out alone, by "Tải tệp lỗi" (UC 4.17 bước 3)', async () => {
      await renderImport();

      await userEvent.click(screen.getByRole('button', { name: 'Tải tệp lỗi' }));

      await waitFor(() => expect(writer.toFile).toHaveBeenCalledTimes(1));
      expect(writer.toFile).toHaveBeenCalledWith(`Dong-loi-${FILE_NAME}`);
      const [sheet] = writer.writeXlsxFile.mock.calls[0]?.[0] ?? [];
      expect(sheet?.sheet).toBe('Bút toán nhập bù');
      // The header, then the one row left out.
      expect(sheet?.data).toHaveLength(2);
    });

    it('says when the rows left out could not be read', async () => {
      server.use(
        http.get('*/entry-imports/:id/error-rows', () =>
          HttpResponse.json({ code: 'INTERNAL' }, { status: 500 }),
        ),
      );
      await renderImport();
      const skipped = screen.getByRole('region', { name: 'Chứng từ bị bỏ qua' });

      await userEvent.click(within(skipped).getByRole('button', { name: 'Tải tệp lỗi' }));

      expect(await within(skipped).findByRole('alert')).toHaveTextContent(
        'Đã có lỗi xảy ra. Vui lòng thử lại.',
      );
    });

    it('is not for who may only view the books (1307-q9)', async () => {
      await renderImport('ei-2025-07', [EPermissionAction.View]);

      expect(screen.queryByRole('button', { name: /^Tải tệp/ })).not.toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Chứng từ bị bỏ qua' })).toHaveTextContent(
        'Chứng từ PC00003 (dòng 4 của tệp) bị bỏ qua',
      );
    });
  });

  it.each([
    { id: 'ei-0', code: EApiErrorCode.EntryImportNotFound, status: 404 },
    { id: 'not-an-id', code: EApiErrorCode.BadRequest, status: 400 },
  ])('says that there is no such import at the company ($code)', async ({ id, code, status }) => {
    server.use(http.get('*/entry-imports/:id', () => HttpResponse.json({ code }, { status })));
    await renderImport(id);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Không tìm thấy lần nhập này ở Mindra' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Về danh sách lần nhập' })).toHaveAttribute(
      'href',
      '/ledger/entry-imports',
    );
  });

  it('tells who may not see the books why, in the place of the page', async () => {
    signInWith(cells(EPermissionAction.Create), mindraFixture);
    await expectRefusedPage({
      routes,
      route: '/ledger/entry-imports/ei-2025-07',
      sentence: REFUSAL,
    });

    signInWith(cells(EPermissionAction.View), mindraFixture);
    server.use(
      http.get('*/entry-imports/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    renderPage('ei-2025-07');
    expect(await screen.findByText(REFUSAL)).toBeInTheDocument();
  });
});
