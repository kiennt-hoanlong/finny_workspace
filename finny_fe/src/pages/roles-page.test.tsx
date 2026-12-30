import {
  composePermissionCode,
  CONFIRM_PASSWORD_HEADER,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
  PERMISSION_CATALOGUE,
} from '@finny/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import {
  composeRoleMatrixFixture,
  hoanLongFixture,
  renderWithProviders,
  roleMatrixPageFixture,
  server,
  sessionUserFixture,
} from '@/test-utils';

import { LeaveGuard } from './leave-guard';
import { RolesPage } from './roles-page';

import type { IRoleMatrixPreview, ISaveRoleMatrixInput } from '@finny/shared';

const VIEWER = [composePermissionCode(EAuditModule.Fin01, EPermissionAction.View)];

/** The page under the question of the app about unsaved input, as the router places it. */
const GuardedRolesPage = () => (
  <Routes>
    <Route element={<LeaveGuard />}>
      <Route element={<RolesPage />} path="*" />
    </Route>
  </Routes>
);

const renderPage = async (canEdit = true) => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions: VIEWER }),
    ),
    http.get('*/api/backend/roles', () => HttpResponse.json({ ...roleMatrixPageFixture, canEdit })),
  );
  const view = renderWithProviders(<GuardedRolesPage />, { locale: 'vi', route: '/system/roles' });
  await screen.findByRole('heading', { level: 1, name: 'Vai trò và quyền' });
  return view;
};

const selectRole = async (name: string) => {
  const list = screen.getByRole('navigation', { name: 'Vai trò' });
  await userEvent.click(await within(list).findByRole('button', { name }));
  return screen.findByRole('table', { name });
};

const cellBox = (grid: HTMLElement, action: string, module: string) =>
  within(grid).getByRole('checkbox', { name: `${action}, ${module}` });

const rowHeaders = (grid: HTMLElement) =>
  within(grid)
    .getAllByRole('rowheader')
    .map(({ textContent }) => textContent);

const CELL_COUNT = Object.values(PERMISSION_CATALOGUE).flat().length;

describe('RolesPage', () => {
  it('lists the nine roles with what they are for and how many hold them here (H10)', async () => {
    await renderPage();
    const list = within(await screen.findByRole('navigation', { name: 'Vai trò' }));
    expect(await list.findAllByRole('listitem')).toHaveLength(9);
    expect(list.getByText('Người làm kế toán')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Chín vai trò cố định, dùng chung cho mọi pháp nhân. Số người đang giữ đếm tại Hoàn Long, không đếm tài khoản Đã khóa.',
      ),
    ).toBeInTheDocument();
  });

  it('leaves the description out of the header of a role that has none (H10)', async () => {
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({ ...sessionUserFixture, permissions: VIEWER }),
      ),
      http.get('*/api/backend/roles', () =>
        HttpResponse.json({
          ...roleMatrixPageFixture,
          roles: roleMatrixPageFixture.roles.map((role) => ({
            ...role,
            description: null,
            holderCount: 3,
          })),
        }),
      ),
    );
    renderWithProviders(<RolesPage />, { locale: 'vi', route: '/system/roles' });

    expect((await screen.findAllByText('3 người đang giữ')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/^· /)).not.toBeInTheDocument();
  });

  it('opens the access review filtered on the role and the working company (H12)', async () => {
    await renderPage();
    const holders = await screen.findAllByRole('link', { name: /người$/ });
    const chief = holders[Object.values(ECompanyRole).indexOf(ECompanyRole.ChiefAccountant)];
    expect(chief).toHaveAttribute(
      'href',
      `/system/access-review?role=CHIEF_ACCOUNTANT&companyId=${hoanLongFixture.id}`,
    );
  });

  it('shows the cells a row has, and grey cells for the actions it has not (H10, Bảng 4.11d)', async () => {
    await renderPage();
    const grid = await selectRole('Kế toán');
    const row = within(within(grid).getByRole('row', { name: /^FIN-01 Quản trị hệ thống/ }));
    expect(row.getAllByRole('checkbox')).toHaveLength(4);
    expect(row.getAllByRole('cell')).toHaveLength(12);
    expect(cellBox(grid, 'Ghi sổ', 'Bút toán và sổ cái')).toBeChecked();
  });

  it('names each row by its code, FIN-01 in two rows and no FIN-07 (H66, TASK-1511)', async () => {
    await renderPage();
    const grid = await selectRole('Kế toán');
    expect(rowHeaders(grid)).toEqual([
      'FIN-01 Quản trị hệ thống',
      'FIN-01-HR Nhân viên, phòng ban',
      'FIN-02 Danh mục kế toán',
      'FIN-03 Danh bạ đối tác',
      'FIN-04 Kết nối hệ thống',
      'FIN-13 Bút toán và sổ cái',
      'FIN-21 Nhật ký và kiểm toán',
    ]);
  });

  it('has the twelve actions as columns, "Duyệt" without a cell in any row (H67, QT-29 b, c, TASK-1512)', async () => {
    await renderPage();
    const grid = await selectRole('Kế toán');
    const columns = within(grid)
      .getAllByRole('columnheader')
      .map(({ textContent }) => textContent);
    expect(columns).toEqual([
      'Phân hệ',
      'Xem',
      'Tạo',
      'Sửa',
      'Xóa',
      'Ghi sổ',
      'Sửa, hủy bút toán đã ghi sổ',
      'Mở lại',
      'Xuất dữ liệu',
      'Duyệt',
      'Khóa kỳ',
      'Đổi chính sách',
      'Xác nhận chênh lệch',
    ]);
    expect(within(grid).queryByRole('checkbox', { name: /^Duyệt/ })).not.toBeInTheDocument();
  });

  describe('what a cell is for, on hover (4.11 step 3, TASK-1513)', () => {
    const hoverOver = async (element: HTMLElement) => {
      await userEvent.hover(element);
      return screen.findByRole('tooltip');
    };

    it('says it in the words of the row (H68)', async () => {
      await renderPage();
      const grid = await selectRole('Kế toán');
      expect(await hoverOver(cellBox(grid, 'Xem', 'Danh bạ đối tác'))).toHaveTextContent(
        'Xem và tìm đối tác, chọn đối tác trên chứng từ',
      );
      await userEvent.unhover(cellBox(grid, 'Xem', 'Danh bạ đối tác'));
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      expect(await hoverOver(cellBox(grid, 'Mở lại', 'Danh mục kế toán'))).toHaveTextContent(
        'Mở lại kỳ đã khóa',
      );
    });

    it('has a sentence for every cell of every row, (H68)', async () => {
      await renderPage();
      const grid = await selectRole('Kế toán');
      const boxes = within(grid).getAllByRole('checkbox');
      expect(boxes).toHaveLength(CELL_COUNT);
      boxes.forEach((box) => {
        expect(box).toHaveAccessibleDescription(/\S/);
        expect(box).not.toHaveAccessibleDescription(/matrix\./);
      });
    });

    it('says that a grey cell is no action of the module (E120)', async () => {
      await renderPage();
      const grid = await selectRole('Kế toán');
      const row = within(within(grid).getByRole('row', { name: /^FIN-04/ }));
      const approve = row.getAllByRole('cell')[8]?.querySelector('span span') as HTMLElement;
      expect(await hoverOver(approve)).toHaveTextContent('Phân hệ không có hành động này');
    });

    it('shows it to the keyboard as well (E121)', async () => {
      await renderPage();
      const grid = await selectRole('Kế toán');
      act(() => cellBox(grid, 'Tạo', 'Kết nối hệ thống').focus());
      expect(await screen.findByRole('tooltip')).toBeInTheDocument();
    });
  });

  describe('hard-locked cells (H11, H69, 4b to 4e, 4g, TASK-1514)', () => {
    const ACCOUNTING = 'Vai trò Quản trị không xem, không sửa số liệu kế toán';
    const POSTING =
      'Chỉ vai trò Kế toán, Kế toán trưởng được ghi sổ, sửa hoặc hủy bút toán đã ghi sổ, khóa kỳ';
    const ADMINISTRATOR = 'Quản trị viên luôn cần quyền này để vào màn hình quản trị';
    const DIRECTOR = 'Tổng giám đốc luôn xem được rà soát quyền, sổ kế toán và nhật ký';
    const USERS = 'Chỉ vai trò Quản trị quản lý người dùng, vai trò và pháp nhân';
    const RECORDS = 'Quản trị viên không ghi phòng ban, hồ sơ nhân viên';
    const [HR, LEDGER] = ['Nhân viên, phòng ban', 'Bút toán và sổ cái'];
    const AMEND = 'Sửa, hủy bút toán đã ghi sổ';
    const POSTING_CELLS = [
      ['Ghi sổ', LEDGER, 'luôn tắt', POSTING],
      [AMEND, LEDGER, 'luôn tắt', POSTING],
      ['Khóa kỳ', 'Danh mục kế toán', 'luôn tắt', POSTING],
    ];
    const ROWS = [
      ['Quản trị', 'Xem', 'Danh mục kế toán', 'luôn tắt', ACCOUNTING],
      ['Quản trị', 'Tạo', 'Danh bạ đối tác', 'luôn tắt', ACCOUNTING],
      ['Quản trị', 'Ghi sổ', LEDGER, 'luôn tắt', ACCOUNTING],
      ['Quản trị', 'Xuất dữ liệu', 'Nhật ký và kiểm toán', 'luôn tắt', ACCOUNTING],
      ['Quản trị', 'Xem', 'Quản trị hệ thống', 'luôn bật', ADMINISTRATOR],
      ['Quản trị', 'Sửa', 'Quản trị hệ thống', 'luôn bật', ADMINISTRATOR],
      ['Quản trị', 'Tạo', HR, 'luôn tắt', RECORDS],
      ['Quản trị', 'Sửa', HR, 'luôn tắt', RECORDS],
      ['Quản trị', 'Xóa', HR, 'luôn tắt', RECORDS],
      ['Tổng giám đốc', 'Xem', 'Quản trị hệ thống', 'luôn bật', DIRECTOR],
      ['Tổng giám đốc', 'Xem', LEDGER, 'luôn bật', DIRECTOR],
      ['Tổng giám đốc', 'Xem', 'Nhật ký và kiểm toán', 'luôn bật', DIRECTOR],
      ...POSTING_CELLS.map((row) => ['Tổng giám đốc', ...row]),
      ...POSTING_CELLS.map((row) => ['Quản lý', ...row]),
      ['Nhân sự', 'Tạo', 'Quản trị hệ thống', 'luôn tắt', USERS],
      ['Nhân sự', 'Sửa', 'Quản trị hệ thống', 'luôn tắt', USERS],
      ['Nhân sự', 'Xóa', 'Quản trị hệ thống', 'luôn tắt', USERS],
    ] as [string, string, string, string, string][];

    it.each(ROWS)(
      '%s, "%s" of "%s": says "%s" and why, and a click changes nothing',
      async (role, action, module, label, reason) => {
        await renderPage();
        const box = cellBox(await selectRole(role), action, module);
        const lock = within(box.closest('td') as HTMLElement).getByRole('button', { name: label });
        expect(lock).toHaveAccessibleDescription(reason);
        await userEvent.hover(lock);
        expect(await screen.findByRole('tooltip')).toHaveTextContent(reason);

        await userEvent.click(box);
        expect((box as HTMLInputElement).checked).toBe(label === 'luôn bật');
        expect(screen.queryByText(/ô chưa lưu/)).not.toBeInTheDocument();
      },
    );

    it('a cell without a lock carries no such label', async () => {
      await renderPage();
      const grid = await selectRole('Kế toán');
      const cell = cellBox(grid, 'Ghi sổ', 'Bút toán và sổ cái').closest('td') as HTMLElement;
      expect(within(cell).queryByRole('button')).not.toBeInTheDocument();
    });
  });

  it('switches View on with another action (H14)', async () => {
    await renderPage();
    const grid = await selectRole('Quản lý');
    await userEvent.click(cellBox(grid, 'Sửa', 'Kết nối hệ thống'));
    expect(cellBox(grid, 'Xem', 'Kết nối hệ thống')).toBeChecked();
    expect(screen.getByText('2 ô chưa lưu')).toBeInTheDocument();
  });

  describe('View switched off while another action of the row is on (4a, R14, TASK-1515)', () => {
    const VIEW_REQUIRED =
      'Phân hệ này còn quyền khác đang bật. Hãy tắt các quyền đó trước khi tắt quyền Xem';

    it('says so and keeps View on, until the next change', async () => {
      await renderPage();
      const grid = await selectRole('Kế toán');
      await userEvent.click(cellBox(grid, 'Xem', 'Danh bạ đối tác'));

      expect(screen.getByRole('alert')).toHaveTextContent(VIEW_REQUIRED);
      expect(cellBox(grid, 'Xem', 'Danh bạ đối tác')).toBeChecked();
      expect(screen.queryByText(/ô chưa lưu/)).not.toBeInTheDocument();

      await userEvent.click(cellBox(grid, 'Xóa', 'Danh bạ đối tác'));
      expect(screen.queryByText(VIEW_REQUIRED)).not.toBeInTheDocument();
    });

    it('counts the actions switched on and not saved, and lets View go once they are off', async () => {
      await renderPage();
      const grid = await selectRole('Quản lý');
      await userEvent.click(cellBox(grid, 'Sửa', 'Kết nối hệ thống'));
      await userEvent.click(cellBox(grid, 'Xem', 'Kết nối hệ thống'));
      expect(screen.getByRole('alert')).toHaveTextContent(VIEW_REQUIRED);

      await userEvent.click(cellBox(grid, 'Sửa', 'Kết nối hệ thống'));
      await userEvent.click(cellBox(grid, 'Xem', 'Kết nối hệ thống'));
      expect(cellBox(grid, 'Xem', 'Kết nối hệ thống')).not.toBeChecked();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('a role the administrator holds (4f, QT-40 e, R15, TASK-1518)', () => {
    const OWN_ROLE =
      'Bạn đang giữ vai trò này nên không bật thêm được quyền ở phân hệ có số liệu kế toán hoặc tài khoản ngân hàng của đối tác. Hãy nhờ quản trị viên khác, hoặc gỡ vai trò này của chính bạn trước (4.9)';
    const openOwnRole = async () => {
      server.use(
        http.get('*/api/backend/roles/:role/matrix', () =>
          HttpResponse.json(composeRoleMatrixFixture(ECompanyRole.Manager, 1, true)),
        ),
      );
      await renderPage();
      return selectRole('Quản lý');
    };

    it.each([
      ['Tạo', 'Danh mục kế toán'],
      ['Tạo', 'Danh bạ đối tác'],
      ['Sửa', 'Danh bạ đối tác'],
      ['Xóa', 'Danh bạ đối tác'],
      ['Xem', 'Bút toán và sổ cái'],
      ['Xem', 'Nhật ký và kiểm toán'],
    ])('keeps "%s" of "%s" off and says why', async (action, module) => {
      const grid = await openOwnRole();
      await userEvent.click(cellBox(grid, action, module));
      expect(screen.getByRole('alert')).toHaveTextContent(OWN_ROLE);
      expect(cellBox(grid, action, module)).not.toBeChecked();
      expect(screen.queryByText(/ô chưa lưu/)).not.toBeInTheDocument();
    });

    it('switches the other cells: other modules, the export of partners, and off (4.11 kiểm thêm 6)', async () => {
      const grid = await openOwnRole();
      await userEvent.click(cellBox(grid, 'Xem', 'Nhân viên, phòng ban'));
      await userEvent.click(cellBox(grid, 'Xuất dữ liệu', 'Danh bạ đối tác'));
      await userEvent.click(cellBox(grid, 'Xem', 'Danh mục kế toán'));
      expect(screen.getByText('3 ô chưa lưu')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('takes back a cell switched off and not saved: nothing more is switched on (E122)', async () => {
      const grid = await openOwnRole();
      await userEvent.click(cellBox(grid, 'Xem', 'Danh mục kế toán'));
      await userEvent.click(cellBox(grid, 'Xem', 'Danh mục kế toán'));
      expect(cellBox(grid, 'Xem', 'Danh mục kế toán')).toBeChecked();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('switches them on for a role someone else holds, and with a backend that does not say (E123)', async () => {
      const { isHeldByCaller: _left, ...older } = composeRoleMatrixFixture(ECompanyRole.Manager);
      server.use(http.get('*/api/backend/roles/:role/matrix', () => HttpResponse.json(older)));
      await renderPage();
      const grid = await selectRole('Quản lý');
      await userEvent.click(cellBox(grid, 'Tạo', 'Danh bạ đối tác'));
      expect(cellBox(grid, 'Tạo', 'Danh bạ đối tác')).toBeChecked();
    });

    const SAVED_AT = '2026-12-30T04:40:00.000Z';
    const REFUSALS: [code: string, text: string, mentions?: string[]][] = [
      [EApiErrorCode.OwnRoleCellForbidden, OWN_ROLE],
      [
        EApiErrorCode.ViewCellRequired,
        'Phân hệ này còn quyền khác đang bật. Hãy tắt các quyền đó trước khi tắt quyền Xem',
      ],
      [EApiErrorCode.CellHardLocked, 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'],
      [
        EApiErrorCode.RecordChanged,
        'Ma trận quyền của vai trò Quản lý đã được Trần Thị B, Quản trị, đổi lúc 11:40 30/12/2026. Hãy tải lại trang để xem bản mới nhất',
        ['ROLE_PERMISSION', 'Quản lý', '', 'Trần Thị B', 'COMPANY_ADMIN', SAVED_AT],
      ],
      [
        EApiErrorCode.RecordChangedByYou,
        'Bạn vừa đổi ma trận quyền của vai trò Quản lý ở thẻ trình duyệt khác lúc 11:40 30/12/2026. Hãy tải lại trang để xem bản mới nhất',
        ['ROLE_PERMISSION', 'Quản lý', '', SAVED_AT],
      ],
      [EApiErrorCode.CellNotInCatalogue, 'Đã có lỗi xảy ra. Vui lòng thử lại.'],
    ];
    const refuseWith =
      (code: string, mentions: string[] = []) =>
      () =>
        HttpResponse.json({ success: false, code, message: 'refused', mentions }, { status: 409 });

    it.each(REFUSALS)('says the refusal %s of the summary (E124)', async (code, text, mentions) => {
      server.use(http.post('*/api/backend/roles/:role/matrix/preview', refuseWith(code, mentions)));
      await renderPage();
      const grid = await selectRole('Quản lý');
      await userEvent.click(cellBox(grid, 'Tạo', 'Danh bạ đối tác'));
      await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
      expect(await screen.findByRole('alert')).toHaveTextContent(text);
      expect(cellBox(grid, 'Tạo', 'Danh bạ đối tác')).toBeChecked();
    });

    it.each(REFUSALS)(
      'says the refusal %s of the save, in the dialog (E124)',
      async (code, text, mentions) => {
        server.use(http.put('*/api/backend/roles/:role/matrix', refuseWith(code, mentions)));
        await renderPage();
        const grid = await selectRole('Quản lý');
        await userEvent.click(cellBox(grid, 'Tạo', 'Danh bạ đối tác'));
        await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
        const dialog = within(await screen.findByRole('dialog'));
        await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'password123');
        await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));
        expect(await dialog.findByText(text)).toBeInTheDocument();
      },
    );
  });

  it('counts the changes, sums them up, asks for the password, then saves (H13)', async () => {
    const saves: { password: string | null; body: ISaveRoleMatrixInput }[] = [];
    const preview: IRoleMatrixPreview = {
      switchedOn: [
        { module: EAuditModule.Fin04, action: EPermissionAction.Create, isOn: true },
        { module: EAuditModule.Fin04, action: EPermissionAction.Update, isOn: true },
      ],
      switchedOff: [{ module: EAuditModule.Fin21, action: EPermissionAction.View, isOn: false }],
      affectedUserCount: 1,
    };
    server.use(
      http.post('*/api/backend/roles/:role/matrix/preview', () => HttpResponse.json(preview)),
      http.put('*/api/backend/roles/:role/matrix', async ({ request }) => {
        saves.push({
          password: request.headers.get(CONFIRM_PASSWORD_HEADER),
          body: (await request.json()) as ISaveRoleMatrixInput,
        });
        return HttpResponse.json({ switchedOnCount: 2, switchedOffCount: 1 });
      }),
    );
    await renderPage();
    const grid = await selectRole('Kế toán');
    await userEvent.click(cellBox(grid, 'Tạo', 'Kết nối hệ thống'));
    await userEvent.click(cellBox(grid, 'Sửa', 'Kết nối hệ thống'));
    await userEvent.click(cellBox(grid, 'Xem', 'Nhật ký và kiểm toán'));
    expect(screen.getByText('3 ô chưa lưu')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    const dialog = within(
      await screen.findByRole('dialog', { name: 'Lưu quyền của vai trò Kế toán' }),
    );
    expect(dialog.getByText('Sẽ bật (2)')).toBeInTheDocument();
    expect(dialog.getByText('Kết nối hệ thống › Tạo; Kết nối hệ thống › Sửa')).toBeInTheDocument();
    expect(dialog.getByText('Sẽ tắt (1)')).toBeInTheDocument();
    expect(dialog.getByText('Nhật ký và kiểm toán › Xem')).toBeInTheDocument();
    expect(dialog.getByText('1 người đang hoạt động, mọi pháp nhân')).toBeInTheDocument();
    expect(dialog.queryByRole('status')).not.toBeInTheDocument();
    expect(
      dialog.getByText(
        'Lưu quyền của vai trò Kế toán cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn',
      ),
    ).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Đóng' })).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Xác nhận' })).toBeDisabled();
    await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'password123');
    await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));

    expect(
      await screen.findByText('Đã cập nhật quyền của vai trò Kế toán: bật 2, tắt 1'),
    ).toBeInTheDocument();
    expect(saves).toHaveLength(1);
    expect(saves[0]?.password).toBe('password123');
    expect(saves[0]?.body.changes).toHaveLength(3);
    expect(saves[0]?.body.version).toBe(1);
    expect(screen.queryByText(/ô chưa lưu/)).not.toBeInTheDocument();
  });

  it('says in the summary that switching on an accounting row is told at once (H15)', async () => {
    server.use(
      http.post('*/api/backend/roles/:role/matrix/preview', () =>
        HttpResponse.json({
          switchedOn: [
            { module: EAuditModule.Fin02, action: EPermissionAction.Export, isOn: true },
          ],
          switchedOff: [],
          affectedUserCount: 0,
        }),
      ),
    );
    await renderPage();
    const grid = await selectRole('Xem báo cáo');
    await userEvent.click(cellBox(grid, 'Xuất dữ liệu', 'Danh mục kế toán'));
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByRole('status')).toHaveTextContent(
      'Bật ô ở hàng Danh mục kế toán gửi ngay thông báo kiểm soát cho Tổng giám đốc của mọi pháp nhânLần đổi này vào báo cáo cuối tháng.',
    );
  });

  it('drops the changes on "Hủy"', async () => {
    await renderPage();
    const grid = await selectRole('Quản lý');
    await userEvent.click(cellBox(grid, 'Tạo', 'Danh bạ đối tác'));
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
    expect(cellBox(grid, 'Tạo', 'Danh bạ đối tác')).not.toBeChecked();
    expect(screen.queryByText(/ô chưa lưu/)).not.toBeInTheDocument();
  });

  it('only shows the matrix to someone who may not edit it (E20, 1a)', async () => {
    await renderPage(false);
    const grid = await selectRole('Kế toán');
    expect(cellBox(grid, 'Tạo', 'Kết nối hệ thống')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument();
  });

  it('asks 5a before leaving with cells not saved; staying keeps them (E19)', async () => {
    const { router } = await renderPage();
    const grid = await selectRole('Kế toán');
    await userEvent.click(cellBox(grid, 'Tạo', 'Kết nối hệ thống'));
    void router.navigate('/system/access-review');

    const dialog = within(
      await screen.findByRole('dialog', { name: 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?' }),
    );
    await userEvent.click(dialog.getByRole('button', { name: 'Ở lại' }));
    expect(router.state.location.pathname).toBe('/system/roles');
    expect(cellBox(grid, 'Tạo', 'Kết nối hệ thống')).toBeChecked();

    void router.navigate('/system/access-review');
    await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/system/access-review'));
  });

  describe('leaving the page while "Sửa vai trò" holds something typed (mục 6 dòng 19 g)', () => {
    const typeName = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));
      const box = screen.getByRole('textbox', { name: 'Tên vai trò' });
      await userEvent.clear(box);
      await userEvent.type(box, 'Kế toán viên');
      return box;
    };
    const QUESTION = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';

    it('asks on Back; "Ở lại" keeps the words, "Vẫn rời đi" goes back (E77)', async () => {
      const { router } = await renderPage();
      await router.navigate('/system/access-review');
      await router.navigate('/system/roles');
      await selectRole('Kế toán');
      const box = await typeName();

      void router.navigate(-1);
      expect(await screen.findByText(QUESTION)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Ở lại' }));
      expect(screen.queryByText(QUESTION)).not.toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/system/roles');
      expect(box).toHaveValue('Kế toán viên');

      void router.navigate(-1);
      await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/system/access-review'));
    });

    it('asks once when cells are not saved either (E87)', async () => {
      const { router } = await renderPage();
      const grid = await selectRole('Kế toán');
      await userEvent.click(cellBox(grid, 'Tạo', 'Kết nối hệ thống'));
      const box = await typeName();
      void router.navigate('/system/access-review');

      // `getByText` refuses two of them.
      expect(await screen.findByText(QUESTION)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Ở lại' }));
      expect(box).toHaveValue('Kế toán viên');
      expect(cellBox(grid, 'Tạo', 'Kết nối hệ thống')).toBeChecked();
    });

    it('leaves at once when the form is open but untouched', async () => {
      const { router } = await renderPage();
      await selectRole('Kế toán');
      await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));
      void router.navigate('/system/access-review');
      await waitFor(() => expect(router.state.location.pathname).toBe('/system/access-review'));
    });
  });

  it('asks 5a too before showing another role', async () => {
    await renderPage();
    const grid = await selectRole('Kế toán');
    await userEvent.click(cellBox(grid, 'Tạo', 'Kết nối hệ thống'));
    const list = screen.getByRole('navigation', { name: 'Vai trò' });
    await userEvent.click(within(list).getByRole('button', { name: 'Quản lý' }));

    await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
    expect(await screen.findByRole('table', { name: 'Quản lý' })).toBeInTheDocument();
  });

  it('edits the role on screen, says so, and shows the new name everywhere (H46, H48)', async () => {
    let name = 'Kế toán';
    server.use(
      http.patch('*/api/backend/roles/:role', async ({ request }) => {
        ({ name } = (await request.json()) as { name: string });
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await renderPage();
    server.use(
      http.get('*/api/backend/roles', () =>
        HttpResponse.json({
          ...roleMatrixPageFixture,
          roles: roleMatrixPageFixture.roles.map((role) =>
            role.role === ECompanyRole.Accountant ? { ...role, name } : role,
          ),
        }),
      ),
    );
    await selectRole('Kế toán');
    await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));
    const box = screen.getByRole('textbox', { name: 'Tên vai trò' });
    await userEvent.clear(box);
    await userEvent.type(box, 'Kế toán viên');
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Đã lưu vai trò Kế toán viên')).toBeInTheDocument();
    expect(await screen.findByRole('table', { name: 'Kế toán viên' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: 'Vai trò' })).getByRole('button', {
        name: 'Kế toán viên',
      }),
    ).toBeInTheDocument();
  });

  it('keeps the cells not saved through an edit and through the history, closed either way (H50, E76)', async () => {
    server.use(
      http.patch('*/api/backend/roles/:role', () => new HttpResponse(null, { status: 204 })),
    );
    await renderPage();
    const grid = await selectRole('Quản lý');
    await userEvent.click(cellBox(grid, 'Sửa', 'Kết nối hệ thống'));
    expect(screen.getByText('2 ô chưa lưu')).toBeInTheDocument();

    const openHistory = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Lịch sử thay đổi' }));
      return screen.findByRole('dialog', { name: 'Lịch sử thay đổi · Quản lý' });
    };
    await userEvent.click(within(await openHistory()).getByRole('button', { name: 'Đóng' }));
    fireEvent(await openHistory(), new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('Đã lưu vai trò Quản lý')).toBeInTheDocument();

    expect(screen.getByText('2 ô chưa lưu')).toBeInTheDocument();
    expect(
      cellBox(screen.getByRole('table', { name: 'Quản lý' }), 'Sửa', 'Kết nối hệ thống'),
    ).toBeChecked();
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled();
  });

  describe('reading again after the role is renamed while cells are not saved', () => {
    const saveRoleName = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }),
      );
      expect(await screen.findByText('Đã lưu vai trò Quản lý')).toBeInTheDocument();
    };
    const switchCell = async () =>
      userEvent.click(
        cellBox(screen.getByRole('table', { name: 'Quản lý' }), 'Tạo', 'Danh bạ đối tác'),
      );
    const saveMatrix = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
      const dialog = within(await screen.findByRole('dialog'));
      await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'password123');
      await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));
    };

    /** The matrix as the server holds it: a test moves `version` on, as a save of someone else. */
    const stubMatrix = () => {
      const matrix = { version: 1, readCount: 0, sentVersions: [] as number[] };
      server.use(
        http.patch('*/api/backend/roles/:role', () => new HttpResponse(null, { status: 204 })),
        http.get('*/api/backend/roles/:role/matrix', () => {
          matrix.readCount += 1;
          return HttpResponse.json(composeRoleMatrixFixture(ECompanyRole.Manager, matrix.version));
        }),
        http.put('*/api/backend/roles/:role/matrix', async ({ request }) => {
          const { version } = (await request.json()) as ISaveRoleMatrixInput;
          matrix.sentVersions.push(version);
          if (version !== matrix.version) {
            return HttpResponse.json(
              { success: false, code: EApiErrorCode.RecordChanged, message: 'changed' },
              { status: 409 },
            );
          }
          matrix.version += 1;
          return HttpResponse.json({ switchedOnCount: 2, switchedOffCount: 0 });
        }),
      );
      return matrix;
    };
    const waitForReads = async (matrix: { readCount: number }, count: number) =>
      waitFor(() => expect(matrix.readCount).toBe(count));

    it('saves from the version the first cell was switched at, not one someone else saved since', async () => {
      const matrix = stubMatrix();
      await renderPage();
      await selectRole('Quản lý');
      await switchCell();
      const reads = matrix.readCount;

      matrix.version = 2;
      await saveRoleName();
      await waitForReads(matrix, reads + 1);
      await saveMatrix();

      await waitFor(() => expect(matrix.sentVersions).toEqual([1]));
      expect(screen.queryByText(/^Đã cập nhật quyền/)).not.toBeInTheDocument();
    });

    it('takes the version read last once the changes are dropped', async () => {
      const matrix = stubMatrix();
      await renderPage();
      await selectRole('Quản lý');
      await switchCell();
      const reads = matrix.readCount;
      matrix.version = 2;
      await saveRoleName();
      await waitForReads(matrix, reads + 1);

      await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
      await switchCell();
      await saveMatrix();

      expect(await screen.findByText(/^Đã cập nhật quyền/)).toBeInTheDocument();
      expect(matrix.sentVersions).toEqual([2]);
    });

    it('does not take its own save for one of someone else, even before the matrix is read again', async () => {
      const matrix = stubMatrix();
      await renderPage();
      await selectRole('Quản lý');
      await switchCell();
      server.use(
        http.get('*/api/backend/roles/:role/matrix', async () => {
          await delay('infinite');
        }),
      );
      await saveMatrix();
      expect(await screen.findByText(/^Đã cập nhật quyền/)).toBeInTheDocument();

      await switchCell();
      await saveMatrix();

      await waitFor(() => expect(matrix.sentVersions).toEqual([1, 2]));
    });

    it('keeps the cells and the sentence when the roles cannot be read again, and offers to retry', async () => {
      stubMatrix();
      await renderPage();
      await selectRole('Quản lý');
      await switchCell();
      server.use(
        http.get('*/api/backend/roles', () => HttpResponse.json({}, { status: 500 }), {
          once: true,
        }),
      );
      await saveRoleName();

      const retry = await screen.findByRole('button', { name: 'Thử lại' });
      expect(screen.getByText('Đã lưu vai trò Quản lý')).toBeInTheDocument();
      expect(screen.getByText('1 ô chưa lưu')).toBeInTheDocument();

      await userEvent.click(retry);
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument(),
      );
      expect(screen.getByText('1 ô chưa lưu')).toBeInTheDocument();
    });

    it('keeps the cells too when it is the matrix that cannot be read again', async () => {
      stubMatrix();
      await renderPage();
      await selectRole('Quản lý');
      await switchCell();
      server.use(
        http.get(
          '*/api/backend/roles/MANAGER/matrix',
          () => HttpResponse.json({}, { status: 500 }),
          {
            once: true,
          },
        ),
      );
      await saveRoleName();

      await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument(),
      );
      expect(screen.getByText('1 ô chưa lưu')).toBeInTheDocument();
    });

    it('shows nothing of the roles any more when reading them again is refused', async () => {
      stubMatrix();
      await renderPage();
      await selectRole('Quản lý');
      server.use(
        http.get('*/api/backend/roles', () =>
          HttpResponse.json(
            { success: false, code: EApiErrorCode.PermissionDenied, message: 'denied' },
            { status: 403 },
          ),
        ),
      );
      await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }),
      );

      expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
  });

  it('offers the history without "Sửa" to someone who may not edit (R39, R40)', async () => {
    await renderPage(false);
    await selectRole('Kế toán');
    expect(screen.getByRole('button', { name: 'Lịch sử thay đổi' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
  });
});
