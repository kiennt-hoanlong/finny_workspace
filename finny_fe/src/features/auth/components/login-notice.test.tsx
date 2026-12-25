import { ELoginNotice } from '@finny/shared';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { LoginNotice } from './login-notice';

import type { ILoginNotice, IWorkingCompany } from '@finny/shared';

const HOAN_LONG = { id: 'c-1', code: 'HL', name: 'Hoàn Long', shortName: null, isActive: true };

const RESIGNED =
  'Bạn đã nghỉ việc ở mọi pháp nhân nên chỉ xem được Hồ sơ của tôi. Nếu bạn đã đi làm lại, hãy báo bộ phận Nhân sự';

const renderLandingPage = (
  notice: ILoginNotice | null,
  activeCompany: IWorkingCompany | null,
  hasResigned = false,
) => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany, hasResigned }),
    ),
  );
  const view = renderWithProviders(<LoginNotice />, { locale: 'vi' });
  return view.router
    .navigate('/', { state: notice ? { loginNotice: notice } : null })
    .then(() => view);
};

describe('LoginNotice', () => {
  it.each([
    [
      '5b',
      { code: ELoginNotice.NoActiveRole, defaultCompanyName: null },
      null,
      'Tài khoản chưa có vai trò ở pháp nhân nào. Hãy liên hệ quản trị viên',
    ],
    ['5c', { code: ELoginNotice.Resigned, defaultCompanyName: null }, null, RESIGNED],
    [
      '5d, default company inactive',
      { code: ELoginNotice.DefaultCompanyInactive, defaultCompanyName: 'Mindra' },
      HOAN_LONG,
      'Mindra đang ngừng hoạt động nên bạn đang làm việc ở Hoàn Long',
    ],
    [
      '5d, no role at the default company',
      { code: ELoginNotice.NoRoleAtDefaultCompany, defaultCompanyName: 'Mindra' },
      HOAN_LONG,
      'Bạn không còn vai trò ở Mindra nên đang làm việc ở Hoàn Long',
    ],
  ])('shows the message of branch %s', async (_branch, notice, activeCompany, text) => {
    await renderLandingPage(notice, activeCompany);
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('tells someone who resigned on every visit, as after a reload (H50)', async () => {
    await renderLandingPage(null, null, true);
    expect(await screen.findByText(RESIGNED)).toBeInTheDocument();
  });

  it('tells them once when the login says so too (H49)', async () => {
    await renderLandingPage({ code: ELoginNotice.Resigned, defaultCompanyName: null }, null, true);
    expect(await screen.findAllByText(RESIGNED)).toHaveLength(1);
  });

  it('shows nothing on a visit that does not come from a login', async () => {
    await renderLandingPage(null, HOAN_LONG);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('ignores navigation state that is not a login notice', async () => {
    const { router } = await renderLandingPage(null, HOAN_LONG);
    await router.navigate('/', { state: { loginNotice: { code: 'SOMETHING_ELSE' } } });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
