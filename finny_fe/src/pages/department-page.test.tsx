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
  expectDayRefused,
  mindraFixture,
  retypeDay,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

import { routes } from '../router';

import type { IDepartmentTree, IDepartmentTreeRow } from '@finny/shared';

const VIEW = composePermissionCode(EAuditModule.Fin01Hr, EPermissionAction.View);
/** Figma names the company by its short name on this page (736:295173, 739:97574). */
const MINDRA = { ...mindraFixture, name: 'Công ty TNHH Mindra', shortName: 'Mindra' };
const ROW_BUTTONS = ['Lịch sử thay đổi', 'Sửa', 'Ngừng dùng', 'Xóa'];
const SUBTITLE =
  'Cây phòng ban của Mindra. Sửa, Ngừng dùng, Dùng lại, Xóa, Lịch sử thay đổi áp dụng cho dòng đang chọn.';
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
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

const answerTree = (tree: IDepartmentTree): void => {
  server.use(http.get('*/api/backend/departments', () => HttpResponse.json(tree)));
};

/** The backend refuses a write on a department with `code`. */
const refuse = (
  method: 'post' | 'delete',
  path: string,
  code: EApiErrorCode,
  mentions: string[] = [],
): void => {
  server.use(
    http[method](`*/api/backend/departments/${path}`, () =>
      HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 }),
    ),
  );
};

/** The toast at the top right: a status for a result, an alert for a refusal. */
const findToast = async (role: 'status' | 'alert', text: string): Promise<HTMLElement> =>
  screen.findByText(text, { selector: `[role="${role}"] *` });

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
    expect(screen.getByText(SUBTITLE)).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Đường dẫn' })).not.toBeInTheDocument();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows.map((row) => row.textContent)).toEqual([
      'MãTênTrưởng phòngSố nhân viênTrạng thái',
      'BGDBan Giám đốcLê Quốc Bảo2Đang dùng',
      'CLBộ phận Chiến lược1Đang dùng',
      'KDBộ phận Kinh doanh0Ngừng dùng',
      'QCBộ phận QCĐặng Thu Trang2Đang dùng',
    ]);
    expect(screen.getByRole('heading', { level: 2, name: 'Phòng ban' })).toBeInTheDocument();
    expect(screen.getByText('4 phòng ban')).toBeInTheDocument();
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

  describe('a saved department is seen on the tree', () => {
    const [BGD, CL, KD, QC] = departmentTreeFixture.rows as [
      IDepartmentTreeRow,
      IDepartmentTreeRow,
      IDepartmentTreeRow,
      IDepartmentTreeRow,
    ];
    const KT1 = { ...CL, id: 'd-kt1', code: 'KT1', parentId: QC.id, depth: 2 };
    const KT2 = { ...KT1, id: 'd-kt2', code: 'KT2' };
    const queryRow = (code: string) => screen.queryByRole('row', { name: new RegExp(`^${code} `) });
    /** Answers the save with `saved`, and the reads after it with `rows`. */
    const answerSave = (method: 'post' | 'patch', saved: IDepartmentTreeRow, rows: unknown[]) => {
      const bodies: unknown[] = [];
      server.use(
        http[method](
          `*/api/backend/departments${method === 'patch' ? '/:id' : ''}`,
          async ({ request }) => {
            bodies.push(await request.json());
            server.use(
              http.get('*/api/backend/departments', () =>
                HttpResponse.json({ canCreate: true, rows }),
              ),
            );
            return HttpResponse.json(saved);
          },
        ),
      );
      return bodies;
    };

    it('H36, E29 "Thêm phòng ban" opens the branches of the new row, without selecting it', async () => {
      answerTree({ canCreate: true, rows: [BGD, CL, KD, QC, KT1] });
      answerSave('post', KT2, [BGD, CL, KD, QC, KT1, KT2]);
      renderApp('/system/departments?department=d-bgd');
      await findRow('KT1');
      await press('QC');
      await press('BGD');
      expect(queryRow('QC')).not.toBeInTheDocument();

      await press('Thêm phòng ban');
      await userEvent.type(await screen.findByLabelText('Mã phòng ban'), 'KT2');
      await userEvent.type(screen.getByLabelText('Tên phòng ban'), 'Nhóm 2');
      await press('Lưu');

      await findToast('status', 'Đã lưu phòng ban KT2');
      expect(await screen.findByRole('row', { name: /^KT2 / })).toHaveAttribute(
        'aria-selected',
        'false',
      );
      expect(await findRow('BGD')).toHaveAttribute('aria-selected', 'true');
      // By hand as before: it stays closed.
      await press('QC');
      expect(queryRow('KT2')).not.toBeInTheDocument();
    });

    it('H37 "Sửa" opens the closed branch the department moved to', async () => {
      const moved = { ...CL, parentId: QC.id, depth: 2 };
      answerTree({ canCreate: true, rows: [BGD, CL, KD, QC, KT1] });
      const bodies = answerSave('patch', moved, [BGD, KD, QC, moved, KT1]);
      renderApp('/system/departments?department=d-cl');
      await findRow('KT1');
      // By the keyboard: a click on the arrow selects QC too.
      screen.getByRole('button', { name: 'QC' }).focus();
      await userEvent.keyboard('{ArrowLeft}');
      expect(queryRow('KT1')).not.toBeInTheDocument();

      await press('Sửa');
      await userEvent.click(await screen.findByRole('combobox', { name: 'Phòng ban cha' }));
      await userEvent.click(await screen.findByRole('option', { name: 'QC · Bộ phận QC' }));
      await press('Lưu');

      await findToast('status', 'Đã lưu phòng ban CL');
      expect(bodies).toMatchObject([{ parentId: QC.id }]);
      expect(await screen.findByRole('row', { name: /^KT1 / })).toBeInTheDocument();
      expect(queryRow('CL')).toHaveAttribute('aria-selected', 'true');
    });

    it('E30 the branch stays open once the new department is deleted', async () => {
      const before = [BGD, CL, KD, QC, KT1];
      answerTree({ canCreate: true, rows: before });
      answerSave('post', KT2, [...before, KT2]);
      renderApp();
      await findRow('KT1');
      await press('QC');
      await press('Thêm phòng ban');
      await userEvent.type(await screen.findByLabelText('Mã phòng ban'), 'KT2');
      await userEvent.type(screen.getByLabelText('Tên phòng ban'), 'Nhóm 2');
      await press('Lưu');
      await userEvent.click(await screen.findByRole('row', { name: /^KT2 / }));

      await press('Xóa');
      answerTree({ canCreate: true, rows: before });
      const dialog = screen.getByRole('dialog', { name: 'Xóa phòng ban' });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

      await findToast('status', 'Đã xóa phòng ban KT2');
      await waitFor(() => expect(queryRow('KT2')).not.toBeInTheDocument());
      expect(queryRow('KT1')).toBeInTheDocument();
    });
  });

  it('offers the row buttons the selected row allows (H20, B9)', async () => {
    renderApp();
    await findRow('QC');

    expect(buttonNames()).toEqual(['Thêm phòng ban']);
    await selectRow('QC');
    expect(await findRow('QC')).toHaveAttribute('aria-selected', 'true');
    expect(buttonNames()).toEqual([...ROW_BUTTONS, 'Thêm phòng ban']);
    // Inactive: "Dùng lại" in place of "Ngừng dùng" (Figma 824:13910).
    await selectRow('KD');
    expect(buttonNames()).toEqual(['Lịch sử thay đổi', 'Sửa', 'Dùng lại', 'Xóa', 'Thêm phòng ban']);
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
    // Figma 824:14879 keeps the whole sentence and adds rule 6b under it.
    expect(screen.getByText(SUBTITLE)).toBeInTheDocument();
    expect(screen.getByText('Chỉ người giữ vai trò Nhân sự thêm, sửa được')).toBeInTheDocument();
  });

  it('does not show rule 6b to a user who may add departments', async () => {
    renderApp();
    await findRow('QC');

    expect(screen.queryByText(/Chỉ người giữ vai trò Nhân sự/)).not.toBeInTheDocument();
  });

  describe('a company without departments (Figma 824:15104)', () => {
    it('says there is none, and opens "Thêm phòng ban" from the empty state', async () => {
      answerTree({ canCreate: true, rows: [] });
      renderApp();

      expect(await screen.findByText('Chưa có phòng ban nào')).toBeInTheDocument();
      expect(
        screen.getByText('Bấm Thêm phòng ban để dựng cây phòng ban của pháp nhân này.'),
      ).toBeInTheDocument();
      expect(screen.getByText('Cây phòng ban của Mindra.')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      const [, emptyStateButton] = screen.getAllByRole('button', { name: 'Thêm phòng ban' });
      if (!emptyStateButton) throw new Error('No button in the empty state');
      await userEvent.click(emptyStateButton);
      expect(await screen.findByRole('dialog', { name: 'Thêm phòng ban' })).toBeInTheDocument();
    });

    it('offers no button to a user who may not add one', async () => {
      answerTree({ canCreate: false, rows: [] });
      renderApp();

      expect(await screen.findByText('Chưa có phòng ban nào')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Thêm phòng ban' })).not.toBeInTheDocument();
    });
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

  it('stops using the selected department once confirmed (H26)', async () => {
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
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng dùng' }));

    expect(await findToast('status', 'Đã ngừng dùng phòng ban QC')).toBeInTheDocument();
    expect(ids).toEqual(['d-qc']);
  });

  it('says why a department with active children cannot stop (5a, Figma 824:13663)', async () => {
    refuse('post', ':id/deactivate/checks', EApiErrorCode.DepartmentHasActiveChildren);
    renderApp('/system/departments?department=d-bgd');
    await findRow('BGD');
    await press('Ngừng dùng');

    expect(
      await findToast(
        'alert',
        'Phòng ban còn phòng ban con đang dùng. Hãy ngừng dùng các phòng ban con trước',
      ),
    ).toBeInTheDocument();
  });

  it('uses the selected inactive department again (Figma 824:13148)', async () => {
    const ids: unknown[] = [];
    server.use(
      http.post('*/api/backend/departments/:id/reactivate', ({ params }) => {
        ids.push(params.id);
        return HttpResponse.json(departmentTreeFixture.rows[2]);
      }),
    );
    renderApp('/system/departments?department=d-kd');
    await findRow('KD');
    await press('Dùng lại');

    expect(await findToast('status', 'Đã dùng lại phòng ban KD')).toBeInTheDocument();
    expect(ids).toEqual(['d-kd']);
  });

  it('names the inactive parent when a department cannot be used again (5b, Figma 824:13399)', async () => {
    refuse('post', ':id/reactivate', EApiErrorCode.DepartmentParentInactive, ['PT']);
    renderApp('/system/departments?department=d-kd');
    await findRow('KD');
    await press('Dùng lại');

    expect(
      await findToast(
        'alert',
        'Phòng ban cha PT đang ngừng dùng. Hãy dùng lại phòng ban cha trước',
      ),
    ).toBeInTheDocument();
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

      expect(await findToast('status', 'Đã lưu phòng ban BGD')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(bodies).toEqual([
        {
          code: 'KT',
          name: 'Nhóm Kiểm thử tự động',
          parentId: 'd-qc',
          headEmployeeId: null,
          isHrDepartment: false,
        },
      ]);
    });

    it('marks the new department as the HR department when the box is ticked (H70)', async () => {
      const bodies: unknown[] = [];
      server.use(
        http.post('*/api/backend/departments', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json(departmentTreeFixture.rows[0], { status: 201 });
        }),
      );
      renderApp();
      await press('Thêm phòng ban');
      await userEvent.type(await screen.findByLabelText('Mã phòng ban'), 'NS');
      await userEvent.type(screen.getByLabelText('Tên phòng ban'), 'Phòng Nhân sự');
      const box = screen.getByRole('checkbox', { name: 'Là Bộ phận Nhân sự' });

      expect(box).not.toBeChecked();
      await userEvent.click(box);
      await press('Lưu');

      await findToast('status', 'Đã lưu phòng ban BGD');
      expect(bodies).toMatchObject([{ code: 'NS', isHrDepartment: true }]);
    });

    it('says under the box which department of the company already carries the mark (3f, R63)', async () => {
      server.use(
        http.post('*/api/backend/departments', () =>
          HttpResponse.json(
            {
              code: EApiErrorCode.FieldsRejected,
              fieldErrors: [
                {
                  field: 'isHrDepartment',
                  code: EApiErrorCode.DepartmentHrFlagTaken,
                  mentions: ['Mindra', 'NS'],
                },
              ],
            },
            { status: 400 },
          ),
        ),
      );
      renderApp();
      await press('Thêm phòng ban');
      await userEvent.type(await screen.findByLabelText('Mã phòng ban'), 'KT');
      await userEvent.type(screen.getByLabelText('Tên phòng ban'), 'Nhóm Kiểm thử tự động');
      await userEvent.click(screen.getByRole('checkbox', { name: 'Là Bộ phận Nhân sự' }));
      await press('Lưu');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Mindra đã có phòng mang dấu Bộ phận Nhân sự là NS. Hãy bỏ dấu ở phòng đó trước',
      );
      expect(screen.getByRole('dialog', { name: 'Thêm phòng ban' })).toBeInTheDocument();
    });

    it('says under each field why it was refused (3b, 3d, R25)', async () => {
      server.use(
        http.post('*/api/backend/departments', () =>
          HttpResponse.json(
            {
              code: EApiErrorCode.FieldsRejected,
              fieldErrors: [
                {
                  field: 'code',
                  code: EApiErrorCode.DepartmentCodeTaken,
                  mentions: ['Mindra', 'QC'],
                },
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
        'Mã phòng ban QC đã có ở Mindra. Hãy nhập mã phòng ban khác',
        'Tài khoản A đã bị khóa. Hãy chọn người khác',
      ]);
    });
  });

  it('shows note 3e in "Thêm phòng ban" once a head without the Manager role is chosen', async () => {
    renderApp();
    await press('Thêm phòng ban');
    const dialog = await screen.findByRole('dialog', { name: 'Thêm phòng ban' });
    await userEvent.click(await within(dialog).findByRole('combobox', { name: 'Trưởng phòng' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Đặng Thu Trang' }));

    expect(dialog).toHaveTextContent(`${NOTE_3E}Vẫn lưu được.`);
  });

  it('marks a missing name before sending (3a)', async () => {
    renderApp();
    await press('Thêm phòng ban');
    await userEvent.type(await screen.findByLabelText('Mã phòng ban'), 'UD');
    await press('Lưu');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa nhập Tên phòng ban. Hãy nhập Tên phòng ban',
    );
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

      expect(await findToast('status', 'Đã lưu phòng ban QC')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(bodies).toEqual([
        {
          name: 'Bộ phận QC',
          parentId: 'd-bgd',
          headEmployeeId: 'e-bao',
          isHrDepartment: false,
          updatedAt: departmentTreeFixture.rows[3]?.updatedAt,
        },
      ]);
    });

    it('shows the mark of the HR department ticked, and takes it off on a save (H71)', async () => {
      const bodies: unknown[] = [];
      answerTree({
        ...departmentTreeFixture,
        rows: departmentTreeFixture.rows.map((row) =>
          row.id === 'd-qc' ? { ...row, isHrDepartment: true } : row,
        ),
      });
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
      const box = await within(dialog).findByRole('checkbox', { name: 'Là Bộ phận Nhân sự' });

      expect(box).toBeChecked();
      await userEvent.click(box);
      await press('Lưu');

      await findToast('status', 'Đã lưu phòng ban QC');
      expect(bodies).toMatchObject([{ isHrDepartment: false }]);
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

    expect(await findToast('status', 'Đã xóa phòng ban KD')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(ids).toEqual(['d-kd']);
    await waitFor(() => expect(window.location.search).toBe(''));
  });

  it('closes the question and says why a used department cannot go (6a, Figma 824:14633)', async () => {
    refuse('delete', ':id', EApiErrorCode.DepartmentInUse);
    renderApp('/system/departments?department=d-qc');
    await findRow('QC');
    await press('Xóa');
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));

    expect(
      await findToast(
        'alert',
        'Phòng ban đã được dùng nên không xóa được. Hãy ngừng dùng phòng ban này',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await findRow('QC')).toHaveAttribute('aria-selected', 'true');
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

  it('narrows the history to the days chosen (Figma 824:15244)', async () => {
    const asked: string[] = [];
    server.use(
      http.get('*/api/backend/departments/:id/history', ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(departmentHistoryFixture);
      }),
    );
    renderApp('/system/departments?department=d-qc');
    await findRow('QC');
    await press('Lịch sử thay đổi');
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Từ ngày'), '01/01/2027');
    await userEvent.type(within(dialog).getByLabelText('Đến ngày'), '12/01/2027{Enter}');

    await waitFor(() =>
      expect(asked.at(-1)).toBe('?page=1&limit=20&from=2027-01-01&to=2027-01-12'),
    );
  });

  it('US-07 E31 narrows the history by no day that does not exist', async () => {
    const asked: string[] = [];
    server.use(
      http.get('*/api/backend/departments/:id/history', ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(departmentHistoryFixture);
      }),
    );
    renderApp('/system/departments?department=d-qc');
    await findRow('QC');
    await press('Lịch sử thay đổi');
    const dialog = screen.getByRole('dialog');
    const to = within(dialog).getByLabelText('Đến ngày');
    await retypeDay(to, '31/06/2027');

    await expectDayRefused(to, 'Đến ngày', '31/06/2027');
    expect(asked).toEqual(['?page=1&limit=20']);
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
