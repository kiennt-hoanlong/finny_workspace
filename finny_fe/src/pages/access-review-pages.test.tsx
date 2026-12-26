import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { mindraFixture, renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { AccessReviewPage } from './access-review-page';
import { SessionsPage } from './sessions-page';

const VIEW = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const EMPTY_PAGE = {
  success: true,
  data: [],
  meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
};

const LAN = { id: 'u-lan', name: 'Phạm Thị Lan', email: 'qc@mindra.vn' };

const renderPage = (page: React.ReactElement, permissions: string[], searchParams = '') => {
  const paths: string[] = [];
  const queries: URLSearchParams[] = [];
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany: mindraFixture, permissions }),
    ),
    http.get('*/api/backend/access-review/filters', () =>
      HttpResponse.json({ success: true, data: { companies: [], roles: [] } }),
    ),
    http.get('*/api/backend/access-review/sessions/filters', () =>
      HttpResponse.json({ success: true, data: { users: [LAN] } }),
    ),
    http.get('*/api/backend/access-review*', ({ request }) => {
      const { pathname, searchParams: query } = new URL(request.url);
      paths.push(pathname);
      queries.push(query);
      return HttpResponse.json(EMPTY_PAGE);
    }),
  );
  const { router } = renderWithProviders(page, {
    locale: 'vi',
    searchParams,
    hasUrlMemory: true,
    route: '/system',
  });
  return { paths, queries, router };
};

describe('AccessReviewPage', () => {
  it('shows the review to someone with View on FIN-01 (H18)', async () => {
    renderPage(<AccessReviewPage />, [VIEW]);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Rà soát quyền' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quản trị' })).toHaveAttribute('href', '/system');
    expect(
      screen.getByText(
        'Mỗi dòng là một lần gán vai trò. Bấm vào một dòng để mở trang người dùng và chỉnh vai trò.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'In' })).toBeInTheDocument();
  });

  it('is closed without View on FIN-01', async () => {
    const { paths, router } = renderPage(<AccessReviewPage />, []);

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(paths).toEqual([]);
  });
});

describe('SessionsPage', () => {
  it('opens on the sessions tab and switches to the login attempts (H26, H27)', async () => {
    const { paths } = renderPage(<SessionsPage />, [VIEW]);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Phiên đăng nhập' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Phiên đăng nhập' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await screen.findByText('Không có phiên nào đang mở')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Lượt đăng nhập' }));

    expect(
      await screen.findByText('Lượt đăng nhập chỉ để xem, không sửa hay xóa. Dữ liệu lưu 2 năm.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Lượt của email không có tài khoản hiện là "không hợp lệ"'),
    ).toBeInTheDocument();
    await waitFor(() => expect(paths.at(-1)).toBe('/api/backend/access-review/login-attempts'));
  });

  it('keeps the person chosen to the sessions tab (US-08 E61)', async () => {
    const { paths, queries } = renderPage(<SessionsPage />, [VIEW], `?userId=${LAN.id}`);
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Người dùng' })).toHaveValue(
        'Người dùng: Phạm Thị Lan',
      ),
    );

    await userEvent.click(screen.getByRole('tab', { name: 'Lượt đăng nhập' }));

    await waitFor(() => expect(paths.at(-1)).toBe('/api/backend/access-review/login-attempts'));
    expect(queries.at(-1)?.has('userId')).toBe(false);
    expect(screen.queryByRole('combobox', { name: 'Người dùng' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Phiên đăng nhập' }));

    expect(await screen.findByRole('combobox', { name: 'Người dùng' })).toHaveValue(
      'Người dùng: Phạm Thị Lan',
    );
    const sessionQueries = queries.filter((_, index) => paths[index]?.endsWith('/sessions'));
    expect(sessionQueries.length).toBeGreaterThan(0);
    expect(sessionQueries.every((query) => query.get('userId') === LAN.id)).toBe(true);
  });

  it('is closed without View on FIN-01', async () => {
    const { paths, router } = renderPage(<SessionsPage />, []);

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(paths).toEqual([]);
  });
});
