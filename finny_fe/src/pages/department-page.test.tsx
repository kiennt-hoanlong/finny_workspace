import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  departmentHistoryFixture,
  departmentTreeFixture,
  mindraFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from '../router';

import type { IDepartmentTree } from '@finny/shared';

const VIEW = composePermissionCode(EAuditModule.Fin01Hr, EPermissionAction.View);
/** Figma names the company by its short name on this page (736:295173, 739:97574). */
const MINDRA = { ...mindraFixture, name: 'Công ty TNHH Mindra', shortName: 'Mindra' };
const ROW_BUTTONS = ['Lịch sử thay đổi', 'Sửa', 'Ngừng dùng', 'Xóa'];
const NOTE_3E =
  'Người này chưa giữ vai trò Quản lý ở pháp nhân này nên phiếu của phòng ban sẽ do Tổng giám đốc duyệt. Hãy báo quản trị viên nếu cần gán vai trò';

/**
 * The whole app at `route`, for the head of HR working at Mindra. The search params adapter reads
 * the browser's location, so it starts there too.
 */
const renderApp = (route = '/system/departments', width = 1440) => {
  window.history.replaceState(null, '', route);
  stubViewportWidth(width);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: MINDRA,
        permissions: [VIEW],
      }),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

const answerTree = (tree: IDepartmentTree): void => {
  server.use(http.get('*/api/backend/departments', () => HttpResponse.json(tree)));
};

const findRow = async (code: string): Promise<HTMLElement> => {
  const table = await screen.findByRole('table');
  const row = within(table)
    .getAllByRole('row')
    .find((candidate) => candidate.textContent.startsWith(code));
  if (!row) throw new Error(`No row ${code}`);
  return row;
};

const buttonNames = (): string[] =>
  screen
    .getAllByRole('button')
    .map((button) => button.textContent)
    .filter((text) => [...ROW_BUTTONS, 'Thêm phòng ban', 'Dùng lại'].includes(text));

const press = async (name: string): Promise<void> =>
  userEvent.click(await screen.findByRole('button', { name }));

const selectRow = async (code: string): Promise<void> => userEvent.click(await findRow(code));

describe('department page', () => {
  beforeAll(stubModalDialogs);

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('shows the tree of the working company with the columns of the design (H20)', async () => {
    renderApp();

    expect(await screen.findByRole('heading', { level: 1, name: 'Phòng ban' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Cây phòng ban của Mindra. Sửa, Ngừng dùng, Xóa, Lịch sử thay đổi áp dụng cho dòng đang chọn.',
      ),
    ).toBeInTheDocument();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows.map((row) => row.textContent)).toEqual([
      'MãTênTrưởng phòngSố nhân viênTrạng thái',
      'BGDBan Giám đốcLê Quốc Bảo2Đang dùng',
      'CLBộ phận Chiến lược1Đang dùng',
      'KDBộ phận Kinh doanh0Ngừng dùng',
      'QCBộ phận QCĐặng Thu Trang2Đang dùng',
    ]);
    const tabs = screen.getByRole('navigation', { name: 'Quản trị' });
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Phòng ban', 'Nhân viên']);
  });

  it('closes and opens a branch', async () => {
    renderApp();
    await findRow('BGD');

    await userEvent.click(screen.getByRole('button', { name: 'BGD' }));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'BGD' }));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(5);
  });

  it('offers the row buttons the selected row allows (H20, B9)', async () => {
    renderApp();
    await findRow('QC');

    expect(buttonNames()).toEqual(['Thêm phòng ban']);
    await selectRow('QC');
    expect(await findRow('QC')).toHaveAttribute('aria-selected', 'true');
    expect(buttonNames()).toEqual([...ROW_BUTTONS, 'Thêm phòng ban']);
    // Inactive: no "Ngừng dùng"; "Dùng lại" has no design.
    await selectRow('KD');
    expect(buttonNames()).toEqual(['Lịch sử thay đổi', 'Sửa', 'Xóa', 'Thêm phòng ban']);
  });

  it('selects the row a link names (H32)', async () => {
    renderApp('/system/departments?department=d-qc');

    expect(await findRow('QC')).toHaveAttribute('aria-selected', 'true');
  });

  it('shows only "Lịch sử thay đổi" to a user who may only view (6b, R32)', async () => {
    answerTree({
      canCreate: false,
      rows: departmentTreeFixture.rows.map((row) => ({
        ...row,
        actions: { canEdit: false, canDeactivate: false, canReactivate: false, canDelete: false },
      })),
    });
    renderApp('/system/departments?department=d-qc');
    await findRow('QC');

    await waitFor(() => expect(buttonNames()).toEqual(['Lịch sử thay đổi']));
    // Figma draws the sentence only for a writer: the part about the buttons is left out.
    expect(screen.getByText('Cây phòng ban của Mindra.')).toBeInTheDocument();
    expect(screen.queryByText(/Sửa, Ngừng dùng, Xóa/)).not.toBeInTheDocument();
  });

  it('folds all but "Xóa" and "Thêm phòng ban" into "…" on a tablet (Figma 736:295490)', async () => {
    renderApp('/system/departments?department=d-qc', 768);
    await findRow('QC');

    expect(buttonNames()).toEqual(['Xóa', 'Thêm phòng ban']);
    await press('Thao tác khác');
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Lịch sử thay đổi',
      'Sửa',
      'Ngừng dùng',
    ]);
  });

  it('stops using the selected department at once (H26)', async () => {
    const ids: unknown[] = [];
    server.use(
      http.post('*/api/backend/departments/:id/deactivate', ({ params }) => {
        ids.push(params.id);
        return HttpResponse.json(departmentTreeFixture.rows[3]);
      }),
    );
    renderApp('/system/departments?department=d-qc');
    await findRow('QC');
    await press('Ngừng dùng');

    await waitFor(() => expect(ids).toEqual(['d-qc']));
  });

  describe('"Thêm phòng ban"', () => {
    it('adds a department of the working company, then closes (H21)', async () => {
      const bodies: unknown[] = [];
      server.use(
        http.post('*/api/backend/departments', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json(departmentTreeFixture.rows[0], { status: 201 });
        }),
      );
      renderApp();
      await press('Thêm phòng ban');
      const dialog = await screen.findByRole('dialog', { name: 'Thêm phòng ban' });

      expect(await within(dialog).findByLabelText('Pháp nhân')).toHaveValue('MDR · Mindra');
      expect(dialog).toHaveTextContent(
        'Chỉ hiện người có hồ sơ Đang làm việc ở Mindra và đã nối tài khoản đăng nhập',
      );
      await userEvent.type(screen.getByLabelText('Mã phòng ban'), 'KT');
      await userEvent.type(screen.getByLabelText('Tên phòng ban'), 'Nhóm Kiểm thử tự động');
      await userEvent.click(screen.getByRole('combobox', { name: 'Phòng ban cha' }));
      await userEvent.click(await screen.findByRole('option', { name: 'QC · Bộ phận QC' }));
      await press('Lưu');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(bodies).toEqual([
        { code: 'KT', name: 'Nhóm Kiểm thử tự động', parentId: 'd-qc', headEmployeeId: null },
      ]);
    });

    it('says the code is taken under the code (3b, R25)', async () => {
      server.use(
        http.post('*/api/backend/departments', () =>
          HttpResponse.json(
            {
              code: EApiErrorCode.FieldsRejected,
              fieldErrors: [
                { field: 'code', code: EApiErrorCode.DepartmentCodeTaken, mentions: [] },
                { field: 'headEmployeeId', code: EApiErrorCode.UserLocked, mentions: ['A'] },
              ],
            },
            { status: 400 },
          ),
        ),
      );
      renderApp();
      await press('Thêm phòng ban');
      await userEvent.type(await screen.findByLabelText('Mã phòng ban'), 'QC');
      await userEvent.type(screen.getByLabelText('Tên phòng ban'), 'Nhóm Kiểm thử tự động');
      await press('Lưu');

      const alerts = await screen.findAllByRole('alert');
      expect(alerts.map((alert) => alert.textContent)).toEqual([
        'Mã phòng ban đã được dùng trong pháp nhân này. Hãy chọn mã khác',
      ]);
    });
  });

  describe('"Sửa phòng ban"', () => {
    it('shows note 3e for a head without the Manager role, and still saves (H25)', async () => {
      const bodies: unknown[] = [];
      server.use(
        http.patch('*/api/backend/departments/:id', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json(departmentTreeFixture.rows[3]);
        }),
      );
      renderApp('/system/departments?department=d-qc');
      await findRow('QC');
      await press('Sửa');
      const dialog = await screen.findByRole('dialog', { name: 'Sửa phòng ban QC' });

      expect(dialog).toHaveTextContent('Bộ phận QC · Mindra');
      expect(await within(dialog).findByLabelText('Mã phòng ban')).toHaveAttribute('readonly');
      expect(within(dialog).getByLabelText('Pháp nhân')).toHaveValue('Mindra');
      expect(dialog).toHaveTextContent(`${NOTE_3E}Vẫn lưu được.`);
      await userEvent.click(screen.getByRole('combobox', { name: 'Trưởng phòng' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Lê Quốc Bảo' }));
      expect(dialog).not.toHaveTextContent(NOTE_3E);
      await press('Lưu');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(bodies).toEqual([
        {
          name: 'Bộ phận QC',
          parentId: 'd-bgd',
          headEmployeeId: 'e-bao',
          updatedAt: departmentTreeFixture.rows[3]?.updatedAt,
        },
      ]);
    });
  });

  it('deletes the selected department after the question, and selects nothing (H27)', async () => {
    const ids: unknown[] = [];
    server.use(
      http.delete('*/api/backend/departments/:id', ({ params }) => {
        ids.push(params.id);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderApp('/system/departments?department=d-kd');
    await findRow('KD');
    await press('Xóa');

    const dialog = screen.getByRole('dialog', { name: 'Xóa phòng ban' });
    expect(dialog).toHaveTextContent(
      'Xóa phòng ban Bộ phận Kinh doanh? Việc này không hoàn tác được',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(ids).toEqual(['d-kd']);
    await waitFor(() => expect(window.location.search).toBe(''));
  });

  it('shows the change history of the selected department, newest first (H28)', async () => {
    renderApp('/system/departments?department=d-qc');
    await findRow('QC');
    await press('Lịch sử thay đổi');

    const dialog = screen.getByRole('dialog', { name: 'Lịch sử thay đổi · QC Bộ phận QC' });
    expect(dialog).toHaveTextContent('Mới nhất ở trên');
    const table = await within(dialog).findByRole('table');
    const [header, first, second] = within(table).getAllByRole('row');
    expect(header).toHaveTextContent('Thời điểmNgười thao tácViệcTrướcSau');
    expect(first).toHaveTextContent(/Vũ Thị HạnhĐổi trưởng phòngBùi Thị NgọcĐặng Thu Trang$/);
    expect(second).toHaveTextContent(
      /Vũ Thị HạnhThêm phòng banQC · Phòng QC · thuộc Ban Giám đốc$/,
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows a department created without a parent by code and name alone', async () => {
    server.use(
      http.get('*/api/backend/departments/:id/history', () =>
        HttpResponse.json({
          ...departmentHistoryFixture,
          items: departmentHistoryFixture.items.map((entry) => ({ ...entry, parentName: null })),
        }),
      ),
    );
    renderApp('/system/departments?department=d-qc');
    await findRow('QC');
    await press('Lịch sử thay đổi');

    const table = await within(screen.getByRole('dialog')).findByRole('table');
    expect(within(table).getAllByRole('row')[2]).toHaveTextContent(/Thêm phòng banQC · Phòng QC$/);
  });

  it('is closed to a user without View on FIN-01-HR (R02)', async () => {
    stubViewportWidth(1440);
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({ ...sessionUserFixture, activeCompany: mindraFixture, permissions: [] }),
      ),
    );
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <I18nProvider locale="vi">
          <RouterProvider
            router={createMemoryRouter(routes, { initialEntries: ['/system/departments'] })}
          />
        </I18nProvider>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
    ).toBeInTheDocument();
  });
});
