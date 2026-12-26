import {
  composePermissionCode,
  CONFIRM_PASSWORD_HEADER,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  hoanLongFixture,
  renderWithProviders,
  roleMatrixPageFixture,
  server,
  sessionUserFixture,
} from '@/test-utils';

import { RolesPage } from './roles-page';

import type { IRoleMatrixPreview, ISaveRoleMatrixInput } from '@finny/shared';

const VIEWER = [composePermissionCode(EAuditModule.Fin01, EPermissionAction.View)];

const renderPage = async (canEdit = true) => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions: VIEWER }),
    ),
    http.get('*/api/backend/roles', () => HttpResponse.json({ ...roleMatrixPageFixture, canEdit })),
  );
  const view = renderWithProviders(<RolesPage />, { locale: 'vi', route: '/system/roles' });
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
    const row = within(within(grid).getByRole('row', { name: /^Quản trị hệ thống/ }));
    expect(row.getAllByRole('checkbox')).toHaveLength(4);
    expect(row.getAllByRole('cell')).toHaveLength(11);
    expect(cellBox(grid, 'Ghi sổ', 'Bút toán và sổ cái')).toBeChecked();
  });

  it('locks a hard-locked cell and says why on hover (H11, 4c)', async () => {
    await renderPage();
    const grid = await selectRole('Tổng giám đốc');
    expect(cellBox(grid, 'Ghi sổ', 'Bút toán và sổ cái')).toBeDisabled();
    const locks = within(grid).getAllByRole('button', { name: 'Khóa cứng' });
    await userEvent.hover(locks[0] as HTMLElement);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Tổng giám đốc luôn xem được rà soát quyền, sổ kế toán và nhật ký',
    );
  });

  it('switches View on with another action, and keeps View while one is on (H14, R14)', async () => {
    await renderPage();
    const grid = await selectRole('Quản lý');
    await userEvent.click(cellBox(grid, 'Sửa', 'Kết nối hệ thống'));
    expect(cellBox(grid, 'Xem', 'Kết nối hệ thống')).toBeChecked();
    expect(screen.getByText('2 ô chưa lưu')).toBeInTheDocument();

    await userEvent.click(cellBox(grid, 'Xem', 'Kết nối hệ thống'));
    expect(cellBox(grid, 'Xem', 'Kết nối hệ thống')).toBeChecked();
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
      await screen.findByRole('dialog', { name: 'Thay đổi chưa lưu sẽ mất. Vẫn rời đi?' }),
    );
    expect(dialog.getByText('Có 1 ô quyền của vai trò Kế toán chưa lưu.')).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Ở lại' }));
    expect(router.state.location.pathname).toBe('/system/roles');
    expect(cellBox(grid, 'Tạo', 'Kết nối hệ thống')).toBeChecked();

    void router.navigate('/system/access-review');
    await userEvent.click(await screen.findByRole('button', { name: 'Rời trang' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/system/access-review'));
  });

  it('asks 5a too before showing another role', async () => {
    await renderPage();
    const grid = await selectRole('Kế toán');
    await userEvent.click(cellBox(grid, 'Tạo', 'Kết nối hệ thống'));
    const list = screen.getByRole('navigation', { name: 'Vai trò' });
    await userEvent.click(within(list).getByRole('button', { name: 'Quản lý' }));

    await userEvent.click(await screen.findByRole('button', { name: 'Rời trang' }));
    expect(await screen.findByRole('table', { name: 'Quản lý' })).toBeInTheDocument();
  });
});
