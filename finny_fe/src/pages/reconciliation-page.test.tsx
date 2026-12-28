import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  expectRefusedPage,
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  signInWith,
} from '@/test-utils';

import { routes } from '../router';
import { ReconciliationPage } from './reconciliation-page';

const VIEW = [composePermissionCode(EAuditModule.Fin13, EPermissionAction.View)];
const RECONCILIATION_URL = '*/balance-reconciliation/*';

const renderPage = () => renderWithProviders(<ReconciliationPage />, { locale: 'vi' });

/** Counts the reads of the reconciliation: who may not see the books asks for none. */
const countReads = (): { count: number } => {
  const reads = { count: 0 };
  server.events.on('request:start', ({ request }) => {
    if (request.url.includes('/balance-reconciliation/')) reads.count += 1;
  });
  return reads;
};

describe('ReconciliationPage', () => {
  afterEach(() => {
    server.events.removeAllListeners();
  });

  it('shows the screen to someone with View of FIN-13', async () => {
    signInWith(VIEW, mindraFixture);
    renderPage();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Đối soát số dư' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('table', { name: 'Lượt đối soát' })).toBeInTheDocument();
  });

  it('tells someone without View why, and reads no figure', async () => {
    const reads = countReads();
    signInWith([], mindraFixture);
    await expectRefusedPage({
      routes,
      route: '/ledger/reconciliation',
      sentence: 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên',
    });
    expect(reads.count).toBe(0);
  });

  it('tells an administrator that the role sees no accounting figure (UC 4.13 kiểm thêm 2)', async () => {
    const reads = countReads();
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({
          ...sessionUserFixture,
          isAdministrator: true,
          permissions: [],
          activeCompany: mindraFixture,
        }),
      ),
      http.get(RECONCILIATION_URL, () => HttpResponse.json({}, { status: 403 })),
    );
    await expectRefusedPage({
      routes,
      route: '/ledger/reconciliation',
      sentence:
        'Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu',
    });
    expect(reads.count).toBe(0);
  });
});
