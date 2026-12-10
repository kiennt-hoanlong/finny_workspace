import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { mindraFixture, renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { SystemPage } from './system-page';

const view = (module: EAuditModule): string =>
  composePermissionCode(module, EPermissionAction.View);

const renderPage = async (permissions: string[]) => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany: mindraFixture, permissions }),
    ),
  );
  renderWithProviders(
    <>
      <SystemPage />
      <p>loaded</p>
    </>,
    { locale: 'vi' },
  );
  await screen.findByText('loaded');
};

describe('SystemPage', () => {
  it('shows the "Người dùng" tile to someone with View on FIN-01, as the design draws it', async () => {
    await renderPage([view(EAuditModule.Fin01)]);

    expect(await screen.findByRole('heading', { level: 1, name: 'Hệ thống' })).toBeInTheDocument();
    expect(
      screen.getByText('Quản trị · Mindra · mục bạn thấy tùy vai trò tại pháp nhân đang làm việc'),
    ).toBeInTheDocument();
    const section = screen.getByRole('region', { name: 'Người dùng và phân quyền' });
    expect(within(section).getByText('1 mục')).toBeInTheDocument();
    const tile = within(section).getByRole('listitem');
    expect(within(tile).getByText('Người dùng')).toBeInTheDocument();
    expect(
      within(tile).getByText('Tài khoản đăng nhập, khóa và mở khóa, gán vai trò theo pháp nhân'),
    ).toBeInTheDocument();
    expect(within(tile).getByRole('link', { name: 'Mở Người dùng' })).toHaveAttribute(
      'href',
      '/system/users',
    );
  });

  it('shows one tile, whatever else the user may view', async () => {
    await renderPage(Object.values(EAuditModule).map(view));

    await screen.findByRole('heading', { level: 1, name: 'Hệ thống' });
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getAllByRole('region')).toHaveLength(1);
  });

  it.each([
    ['no permission at all', []],
    ['View on other modules only', [view(EAuditModule.Fin21), view(EAuditModule.Fin04)]],
  ])('says there is nothing to see with %s', async (_case, permissions) => {
    await renderPage(permissions);

    expect(await screen.findByText('Bạn không có quyền xem trang này')).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });
});
