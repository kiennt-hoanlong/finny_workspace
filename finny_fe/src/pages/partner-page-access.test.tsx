import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { RequireAuth } from '@/features/auth';
import {
  fin03Cells,
  hoanLongFixture,
  partnerFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  signInWith,
} from '@/test-utils';

import { EditPartnerPage } from './edit-partner-page';
import { NewPartnerPage } from './new-partner-page';
import { PartnerCommandPage } from './partner-command-page';
import { PartnerDetailPage } from './partner-detail-page';
import { PartnerPagesLayout } from './partner-pages-layout';
import { PartnersPage } from './partners-page';
import { RouteError } from './route-error';

import type { IScreenCheckInput } from '@finny/shared';

import type { TLocale } from '@/i18n';

const NO_ACCESS = 'You do not have permission to do this. Contact your administrator';

/**
 * The partner pages under the guards and the error boundary the router gives them: a page shows
 * once the session, and with it the cells of the user, is read.
 */
const renderAt = (route: string, locale?: TLocale) =>
  renderWithProviders(
    <Routes>
      <Route element={<RequireAuth />}>
        <Route index element={<p>home</p>} />
        <Route element={<PartnerPagesLayout />} path="catalogs/partners">
          <Route index element={<PartnersPage />} />
          <Route element={<NewPartnerPage />} path="new" />
          <Route element={<PartnerDetailPage />} path=":id" />
          <Route element={<EditPartnerPage />} path=":id/edit" />
          <Route element={<PartnerCommandPage command="changeCode" />} path=":id/change-code" />
          <Route element={<PartnerCommandPage command="deactivate" />} path=":id/deactivate" />
          <Route element={<PartnerCommandPage command="delete" />} path=":id/delete" />
        </Route>
      </Route>
    </Routes>,
    { route, errorElement: <RouteError />, locale },
  );

/** The dialog over the home page, where a page closed to the user leads. */
const findRefusal = async (sentence: string) => {
  expect(await screen.findByText('home')).toBeInTheDocument();
  return within(await screen.findByRole('dialog')).findByRole('heading', { name: sentence });
};

/** In the place of what the backend refuses to read. */
const findNoAccess = async () => screen.findByRole('heading', { name: NO_ACCESS });

/** The refusals the pages report for the server to log (FIN-01 NFR 11), refused as it would. */
const recordScreenChecks = (): IScreenCheckInput[] => {
  const checks: IScreenCheckInput[] = [];
  server.use(
    http.post('*/api/backend/access/screen-checks', async ({ request }) => {
      checks.push((await request.json()) as IScreenCheckInput);
      return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
    }),
  );
  return checks;
};

describe('the pages of the directory for a user without View (UC 4.1 4b)', () => {
  afterEach(() => {
    focusManager.setFocused(undefined);
    onlineManager.setOnline(true);
  });

  it.each([
    '/catalogs/partners',
    '/catalogs/partners/new',
    '/catalogs/partners/pt-1',
    '/catalogs/partners/pt-1/edit',
    '/catalogs/partners/pt-1/change-code',
    '/catalogs/partners/pt-1/deactivate',
    '/catalogs/partners/pt-1/delete',
  ])('refuses %s, reads no partner, and has the server log it once', async (route) => {
    const readPartners = vi.fn(() => HttpResponse.json(partnerFixture));
    server.use(http.get('*/partners', readPartners), http.get('*/partners/:id', readPartners));
    const checks = recordScreenChecks();
    signInWith([]);
    const { queryClient } = renderAt(route);

    expect(await findRefusal(NO_ACCESS)).toBeInTheDocument();
    await waitFor(() => {
      expect(checks).toHaveLength(1);
      expect(queryClient.isFetching()).toBe(0);
    });

    // Once a visit, however often the window comes back or the network returns.
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    await waitFor(() => {
      expect(queryClient.isFetching()).toBe(0);
    });

    expect(checks).toEqual([
      { module: EAuditModule.Fin03, action: EPermissionAction.View, path: route },
    ]);
    expect(readPartners).not.toHaveBeenCalled();
  });
});

describe('"Thêm đối tác" for the cells of the user (QT-19 c)', () => {
  it('opens for a user with Create on FIN-03', async () => {
    signInWith(fin03Cells(EPermissionAction.Create));
    renderAt('/catalogs/partners/new');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Add partner' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(NO_ACCESS)).not.toBeInTheDocument();
  });

  it('is closed to a user without Create, whatever else they hold', async () => {
    const checks = recordScreenChecks();
    signInWith(
      fin03Cells(EPermissionAction.Update, EPermissionAction.Delete, EPermissionAction.Export),
    );
    renderAt('/catalogs/partners/new');

    expect(await findRefusal(NO_ACCESS)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Partner details' })).not.toBeInTheDocument();
    await waitFor(() => {
      expect(checks).toEqual([
        {
          module: EAuditModule.Fin03,
          action: EPermissionAction.Create,
          path: '/catalogs/partners/new',
        },
      ]);
    });
  });

  it('still opens while the working company is inactive: only the cell decides', async () => {
    signInWith(fin03Cells(EPermissionAction.Create), { ...hoanLongFixture, isActive: false });
    renderAt('/catalogs/partners/new');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Add partner' }),
    ).toBeInTheDocument();
  });
});

describe('"Sửa đối tác" for the cells of the user (QT-19 d)', () => {
  it('opens for a user with Update on FIN-03', async () => {
    signInWith(fin03Cells(EPermissionAction.Update));
    renderAt('/catalogs/partners/pt-1/edit');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Edit partner' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Partner name')).toHaveValue(partnerFixture.name);
  });

  it('is closed to a user without Update, and does not read the partner', async () => {
    const readPartner = vi.fn(() => HttpResponse.json(partnerFixture));
    server.use(http.get('*/partners/:id', readPartner));
    const checks = recordScreenChecks();
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Delete));
    renderAt('/catalogs/partners/pt-1/edit');

    expect(await findRefusal(NO_ACCESS)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await waitFor(() => {
      expect(checks).toEqual([
        {
          module: EAuditModule.Fin03,
          action: EPermissionAction.Update,
          path: '/catalogs/partners/pt-1/edit',
        },
      ]);
    });
    expect(readPartner).not.toHaveBeenCalled();
  });

  it('still opens while the working company is inactive, and says why the save is refused', async () => {
    signInWith(fin03Cells(EPermissionAction.Update), { ...hoanLongFixture, isActive: false });
    server.use(
      http.patch('*/partners/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.CompanyInactive }, { status: 403 }),
      ),
    );
    renderAt('/catalogs/partners/pt-1/edit');

    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));

    const callout = await screen.findByRole('alert');
    expect(callout).toHaveTextContent('The partner was not saved');
    expect(callout).toHaveTextContent(
      'The company you work in is inactive. You can view, but not change anything.',
    );
  });
});

describe('the addresses of "Ngừng dùng" and "Xóa" for the cells of the user (QT-19 e)', () => {
  it.each(['/catalogs/partners/pt-1/deactivate', '/catalogs/partners/pt-1/delete'])(
    'closes %s to a user without Delete, and does not read the partner',
    async (path) => {
      const readPartner = vi.fn(() => HttpResponse.json(partnerFixture));
      server.use(http.get('*/partners/:id', readPartner));
      const checks = recordScreenChecks();
      signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
      renderAt(path);

      expect(await findRefusal(NO_ACCESS)).toBeInTheDocument();
      await waitFor(() => {
        expect(checks).toEqual([
          { module: EAuditModule.Fin03, action: EPermissionAction.Delete, path },
        ]);
      });
      expect(readPartner).not.toHaveBeenCalled();
    },
  );
});

describe('an administrator who opens a page that changes the directory (UC 4.2 1a)', () => {
  const ADMINISTRATOR_REFUSED =
    'Users with the Administrator role cannot add, edit or delete partners. Ask an accountant';

  /** The session of a user who holds the Quản trị role: FIN-03 leaves them View alone. */
  const signInAsAdministrator = (permissions = fin03Cells()) => {
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({
          ...sessionUserFixture,
          permissions,
          activeCompany: hoanLongFixture,
          isAdministrator: true,
        }),
      ),
    );
  };

  it.each([
    ['/catalogs/partners/new', EPermissionAction.Create],
    ['/catalogs/partners/pt-1/edit', EPermissionAction.Update],
    ['/catalogs/partners/pt-1/change-code', EPermissionAction.Update],
    ['/catalogs/partners/pt-1/deactivate', EPermissionAction.Delete],
    ['/catalogs/partners/pt-1/delete', EPermissionAction.Delete],
  ])('says why at %s, and has the server log the refusal', async (path, action) => {
    const readPartner = vi.fn(() => HttpResponse.json(partnerFixture));
    server.use(http.get('*/partners/:id', readPartner));
    const checks = recordScreenChecks();
    signInAsAdministrator();
    renderAt(path);

    expect(await findRefusal(ADMINISTRATOR_REFUSED)).toBeInTheDocument();
    expect(screen.queryByText(NO_ACCESS)).not.toBeInTheDocument();
    await waitFor(() => {
      expect(checks).toEqual([{ module: EAuditModule.Fin03, action, path }]);
    });
    expect(readPartner).not.toHaveBeenCalled();
  });

  it.each([
    '/catalogs/partners/new',
    '/catalogs/partners/pt-1/edit',
    '/catalogs/partners/pt-1/change-code',
    '/catalogs/partners/pt-1/deactivate',
    '/catalogs/partners/pt-1/delete',
  ])('says why at %s without View too, the cell the line then names (UC 4.2 1a)', async (path) => {
    const checks = recordScreenChecks();
    signInAsAdministrator([]);
    renderAt(path);

    expect(await findRefusal(ADMINISTRATOR_REFUSED)).toBeInTheDocument();
    await waitFor(() => {
      expect(checks).toEqual([
        { module: EAuditModule.Fin03, action: EPermissionAction.View, path },
      ]);
    });
  });

  it.each(['/catalogs/partners', '/catalogs/partners/pt-1'])(
    'gives the common refusal at %s, which changes nothing',
    async (path) => {
      signInAsAdministrator([]);
      renderAt(path);

      expect(await findRefusal(NO_ACCESS)).toBeInTheDocument();
      expect(screen.queryByText(ADMINISTRATOR_REFUSED)).not.toBeInTheDocument();
    },
  );

  it('says it in the words of the spec', async () => {
    signInAsAdministrator();
    renderAt('/catalogs/partners/new', 'vi');

    expect(
      await findRefusal(
        'Người giữ vai trò Quản trị không thêm, sửa, xóa đối tác được. Hãy nhờ kế toán',
      ),
    ).toBeInTheDocument();
  });

  it('gives the common refusal to anyone else without the cell', async () => {
    signInWith(fin03Cells());
    renderAt('/catalogs/partners/new');

    expect(await findRefusal(NO_ACCESS)).toBeInTheDocument();
    expect(screen.queryByText(ADMINISTRATOR_REFUSED)).not.toBeInTheDocument();
  });
});

describe('the partner of the URL, when the backend refuses to show it', () => {
  it.each([
    ['/catalogs/partners/pt-1', EApiErrorCode.PermissionDenied],
    ['/catalogs/partners/pt-1', EApiErrorCode.Forbidden],
    ['/catalogs/partners/pt-1/edit', EApiErrorCode.PermissionDenied],
  ])('says %s is closed on a 403 %s, instead of the error page', async (route, code) => {
    signInWith(fin03Cells(EPermissionAction.Update));
    server.use(http.get('*/partners/:id', () => HttpResponse.json({ code }, { status: 403 })));
    renderAt(route);

    expect(await findNoAccess()).toBeInTheDocument();
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });
});
