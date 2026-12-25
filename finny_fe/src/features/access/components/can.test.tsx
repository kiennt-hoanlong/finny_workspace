import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { hoanLongFixture, renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { Can, CanWrite } from './can';
import { NoPermissionNotice } from './no-permission-notice';

const VIEW = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const CREATE = composePermissionCode(EAuditModule.Fin01, EPermissionAction.Create);
const NO_SCREENS =
  'Vai trò của bạn tại Hoàn Long chưa có màn hình nào ở bản hiện tại. Bạn vẫn dùng được trang Hồ sơ của tôi và mục Liên kết tài khoản Lark';
const CATALOGS_ONLY =
  'Ở bản hiện tại bạn xem được danh mục tài khoản và danh mục đối tác. Việc lập phiếu, duyệt phiếu có từ bản sau. Bạn vẫn dùng được Hồ sơ của tôi và Liên kết tài khoản Lark';
const VIEW_ACCOUNTS = composePermissionCode(EAuditModule.Fin02, EPermissionAction.View);
const VIEW_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);

const renderScreen = async (
  permissions: string[],
  activeCompany = sessionUserFixture.activeCompany,
) => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions, activeCompany }),
    ),
  );
  renderWithProviders(
    <>
      <NoPermissionNotice />
      <Can action={EPermissionAction.View} module={EAuditModule.Fin01}>
        <p>user list</p>
      </Can>
      <Can action={EPermissionAction.Create} module={EAuditModule.Fin01}>
        <p>create rights</p>
      </Can>
      <CanWrite action={EPermissionAction.Create} module={EAuditModule.Fin01}>
        <button type="button">add user</button>
      </CanWrite>
      <p>loaded</p>
    </>,
    { locale: 'vi' },
  );
  await screen.findByText('loaded');
};

const shown = (): Record<string, boolean> => ({
  list: screen.queryByText('user list') !== null,
  create: screen.queryByText('create rights') !== null,
  addButton: screen.queryByRole('button', { name: 'add user' }) !== null,
});

describe('Can and CanWrite', () => {
  it('show what the permissions of the user allow', async () => {
    await renderScreen([VIEW, CREATE]);
    expect(await screen.findByText('user list')).toBeInTheDocument();
    expect(shown()).toEqual({ list: true, create: true, addButton: true });
  });

  it('hide an action the user holds no permission for', async () => {
    await renderScreen([VIEW]);
    expect(await screen.findByText('user list')).toBeInTheDocument();
    expect(shown()).toEqual({ list: true, create: false, addButton: false });
  });

  it('hide an action whose module the user cannot view (QT-30 a)', async () => {
    await renderScreen([CREATE]);
    await screen.findByText(/^Vai trò/).catch(() => null);
    expect(shown()).toEqual({ list: false, create: false, addButton: false });
  });

  it('hide the write buttons while the working company is inactive (3c)', async () => {
    await renderScreen([VIEW, CREATE], { ...hoanLongFixture, isActive: false });
    expect(await screen.findByText('user list')).toBeInTheDocument();
    expect(shown()).toEqual({ list: true, create: true, addButton: false });
  });
});

describe('NoPermissionNotice', () => {
  it('tells a user whose roles open no screen what they can still use (6b)', async () => {
    await renderScreen([]);
    expect(await screen.findByText(NO_SCREENS)).toBeInTheDocument();
  });

  it('tells a user who may only view the catalogs what comes later (6b)', async () => {
    await renderScreen([VIEW_ACCOUNTS, VIEW_PARTNERS]);
    expect(await screen.findByText(CATALOGS_ONLY)).toBeInTheDocument();
    expect(screen.queryByText(NO_SCREENS)).not.toBeInTheDocument();
  });

  it('keeps the catalogs text from a user who holds any other permission', async () => {
    await renderScreen([VIEW_ACCOUNTS, VIEW_PARTNERS, VIEW]);
    await screen.findByText('user list');
    expect(screen.queryByText(CATALOGS_ONLY)).not.toBeInTheDocument();
  });

  it('says nothing to a user with a permission', async () => {
    await renderScreen([VIEW]);
    await screen.findByText('user list');
    expect(screen.queryByText(NO_SCREENS)).not.toBeInTheDocument();
  });

  it('says nothing to a user without a working company', async () => {
    await renderScreen([], null);
    expect(screen.queryByText(NO_SCREENS)).not.toBeInTheDocument();
  });
});
