import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { mindraFixture, renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { SystemPage } from './system-page';

const view = (module: EAuditModule): string =>
  composePermissionCode(module, EPermissionAction.View);

const renderPage = async (permissions: string[], isAdministrator = false) => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: mindraFixture,
        permissions,
        isAdministrator,
      }),
    ),
  );
  const { router } = renderWithProviders(
    <>
      <SystemPage />
      <p>loaded</p>
    </>,
    { locale: 'vi', route: '/system' },
  );
  await screen.findByText('loaded');
  return router;
};

describe('SystemPage', () => {
  it('shows the tiles of FIN-01 to someone with View on FIN-01, as the design draws them', async () => {
    await renderPage([view(EAuditModule.Fin01)]);

    expect(await screen.findByRole('heading', { level: 1, name: 'Hệ thống' })).toBeInTheDocument();
    expect(
      screen.getByText('Quản trị · Mindra · mục bạn thấy tùy vai trò tại pháp nhân đang làm việc'),
    ).toBeInTheDocument();
    const section = screen.getByRole('region', { name: 'Người dùng và phân quyền' });
    expect(within(section).getByText('5 mục')).toBeInTheDocument();
    const [users, companies] = within(section).getAllByRole('listitem');
    expect(users).toHaveTextContent(
      'Người dùngTài khoản đăng nhập, khóa và mở khóa, gán vai trò theo pháp nhân',
    );
    expect(
      within(users as HTMLElement).getByRole('link', { name: 'Mở Người dùng' }),
    ).toHaveAttribute('href', '/system/users');
    expect(companies).toHaveTextContent(
      'Pháp nhânHoàn Long, Mindra, kế toán trưởng, Được kiêm nhiệm',
    );
    expect(
      within(companies as HTMLElement).getByRole('link', { name: 'Mở Pháp nhân' }),
    ).toHaveAttribute('href', '/system/companies');
  });

  it('shows the "Phòng ban" tile to someone with View on FIN-01-HR (H31)', async () => {
    await renderPage([view(EAuditModule.Fin01Hr)]);

    await screen.findByRole('heading', { level: 1, name: 'Hệ thống' });
    const tile = screen.getAllByRole('listitem')[0] as HTMLElement;
    expect(tile).toHaveTextContent('Phòng banCây phòng ban và trưởng phòng của từng pháp nhân');
    expect(within(tile).getByRole('link', { name: 'Mở Phòng ban' })).toHaveAttribute(
      'href',
      '/system/departments',
    );
  });

  it('shows the eight built tiles in their two sections, whatever else the user may view', async () => {
    await renderPage(Object.values(EAuditModule).map(view));

    await screen.findByRole('heading', { level: 1, name: 'Hệ thống' });
    expect(screen.getAllByRole('listitem')).toHaveLength(8);
    expect(screen.getAllByRole('region')).toHaveLength(2);
  });

  it.each([
    ['no permission at all', []],
    ['View on other modules only', [view(EAuditModule.Fin13), view(EAuditModule.Fin04)]],
  ])('leads home with %s', async (_case, permissions) => {
    server.use(
      http.get('*/api/backend/approvals/access', () => HttpResponse.json({ isVisible: false })),
    );
    const router = await renderPage(permissions);

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });
});

describe('SystemPage for a CEO or a requester who may view no tile (FIN-21 4.9 bước 4)', () => {
  it('leads on to "Xác nhận của Tổng giám đốc"', async () => {
    server.use(
      http.get('*/api/backend/approvals/access', () => HttpResponse.json({ isVisible: true })),
    );
    const { router } = renderWithProviders(<SystemPage />, { locale: 'vi', route: '/system' });

    await waitFor(() => expect(router.state.location.pathname).toBe('/system/ceo-approvals'));
  });

  describe('the place of "Nhật ký" for who may not view FIN-21 (FIN-21 UC-02 E1)', () => {
    const NOTE =
      'Nhật ký truy cập do Kế toán trưởng, Tổng giám đốc xem. Lịch sử của người dùng, vai trò xem ngay trên trang của bản ghi';

    it('tells an administrator who reads the log, where its tile would be (H62)', async () => {
      await renderPage([view(EAuditModule.Fin01)], true);

      await screen.findByRole('heading', { level: 1, name: 'Hệ thống' });
      expect(screen.getByText(NOTE)).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Mở Nhật ký' })).not.toBeInTheDocument();
    });

    it('tells nothing to another user without the cell, nor to who holds it', async () => {
      await renderPage([view(EAuditModule.Fin01)]);
      await screen.findByRole('heading', { level: 1, name: 'Hệ thống' });
      expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
    });

    it('shows the tile, not the sentence, to an administrator who holds the cell', async () => {
      await renderPage([view(EAuditModule.Fin01), view(EAuditModule.Fin21)], true);

      await screen.findByRole('heading', { level: 1, name: 'Hệ thống' });
      expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
    });
  });
});
